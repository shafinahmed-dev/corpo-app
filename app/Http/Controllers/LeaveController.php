<?php

namespace App\Http\Controllers;

use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Organization;
use App\Models\OrgHoliday;
use App\Models\OrgMember;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LeaveController extends Controller

{
    private const VALID_WEEKDAYS = [
        'sunday',
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday',
    ];

    private function currentMember(Request $request): OrgMember
    {
        $user = $request->user();
        abort_unless($user && $user->active_org_id, 403, 'No active workspace selected.');

        $member = OrgMember::with('organization')
            ->where('org_id', $user->active_org_id)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        abort_unless($member, 403, 'You are not an active member of this workspace.');

        return $member;
    }

    private function authorizePolicyAdmin(OrgMember $actor): void
    {
        abort_unless(
            $actor->hasBadge('ORG_OWNER') || $actor->hasBadge('HR_ADMIN'),
            403,
            'Only Workspace Owners and HR Admins can manage leave policies, holidays, and duty schedules.'
        );
    }

    private function seedStarterLeaveTypesOnce(Organization $org): void
    {
        if ($org->leave_defaults_seeded) {
            return;
        }

        if (! LeaveType::where('org_id', $org->id)->exists()) {
            $defaults = [
                ['name' => 'Casual Leave', 'code' => 'CL', 'annual_days' => 10, 'is_paid' => true, 'color' => '#2563EB'],
                ['name' => 'Sick Leave', 'code' => 'SL', 'annual_days' => 14, 'is_paid' => true, 'color' => '#4E92A6'],
                ['name' => 'Annual Leave', 'code' => 'AL', 'annual_days' => 12, 'is_paid' => true, 'color' => '#141416'],
            ];

            foreach ($defaults as $type) {
                LeaveType::create([
                    'org_id' => $org->id,
                    ...$type,
                    'is_active' => true,
                ]);
            }
        }

        $org->update(['leave_defaults_seeded' => true]);
    }

    private function computeDutyHours(string $start, string $end): float
    {
        $startTime = Carbon::createFromFormat('H:i', $start);
        $endTime = Carbon::createFromFormat('H:i', $end);

        if ($endTime->lessThanOrEqualTo($startTime)) {
            $endTime->addDay();
        }

        return round($startTime->diffInMinutes($endTime) / 60, 2);
    }

    private function calculateWorkingDays(
        int $orgId,
        array $weekendDays,
        bool $sandwichEnabled,
        Carbon $start,
        Carbon $end
    ): int {
        $holidayDates = OrgHoliday::where('org_id', $orgId)
            ->whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->pluck('date')
            ->map(fn ($d) => Carbon::parse($d)->toDateString())
            ->all();

        $workingCount = 0;
        $firstWorkingDay = null;
        $lastWorkingDay = null;

        foreach (CarbonPeriod::create($start, $end) as $day) {
            $weekday = strtolower($day->englishDayOfWeek);
            $isWeekend = in_array($weekday, $weekendDays, true);
            $isHoliday = in_array($day->toDateString(), $holidayDates, true);

            if ($isWeekend || $isHoliday) {
                continue;
            }

            $workingCount++;
            if ($firstWorkingDay === null) {
                $firstWorkingDay = $day->copy();
            }
            $lastWorkingDay = $day->copy();
        }

        if ($workingCount === 0 || $firstWorkingDay === null || $lastWorkingDay === null) {
            return 0;
        }

        if ($sandwichEnabled) {
            return (int) $firstWorkingDay->diffInDays($lastWorkingDay) + 1;
        }

        return $workingCount;
    }

    private function canReviewRequest(OrgMember $actor, LeaveRequest $leaveRequest): bool
    {
        if ($leaveRequest->org_id !== $actor->org_id || $leaveRequest->member_id === $actor->id) {
            return false;
        }

        if (
            $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE')
        ) {
            return true;
        }

        return $leaveRequest->member?->manager_id === $actor->id;
    }

    public function index(Request $request): Response
    {
        $actor = $this->currentMember($request);
        $org = $actor->organization;
        $orgId = $actor->org_id;

        $this->seedStarterLeaveTypesOnce($org);

        $year = now()->year;
        $leaveTypes = LeaveType::where('org_id', $orgId)
            ->orderBy('id')
            ->get();

        $activeLeaveTypes = $leaveTypes->where('is_active', true)->values();

        $myYearRequests = LeaveRequest::where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->whereYear('start_date', $year)
            ->whereIn('status', ['approved', 'pending'])
            ->get();

        $balances = $activeLeaveTypes->map(function (LeaveType $type) use ($myYearRequests) {
            $used = (float) $myYearRequests
                ->where('leave_type_id', $type->id)
                ->where('status', 'approved')
                ->sum('days_count');
            $pending = (float) $myYearRequests
                ->where('leave_type_id', $type->id)
                ->where('status', 'pending')
                ->sum('days_count');

            return [
                'id' => $type->id,
                'name' => $type->name,
                'code' => $type->code,
                'color' => $type->color,
                'is_paid' => $type->is_paid,
                'allocated' => $type->annual_days,
                'used' => $used,
                'pending' => $pending,
                'remaining' => max(0, $type->annual_days - $used - $pending),
            ];
        })->values();

        $myRequests = LeaveRequest::with(['leaveType:id,name,code,color', 'reviewer.user:id,name'])
            ->where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->latest('id')
            ->limit(30)
            ->get();

        $isGlobalApprover = $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE');

        $directReportIds = OrgMember::where('org_id', $orgId)
            ->where('manager_id', $actor->id)
            ->pluck('id')
            ->all();

        $pendingApprovalsQuery = LeaveRequest::with([
            'member.user:id,name,email',
            'member.department:id,name',
            'leaveType:id,name,code,color',
        ])
            ->where('org_id', $orgId)
            ->where('status', 'pending')
            ->where('member_id', '!=', $actor->id)
            ->orderBy('start_date');

        if (! $isGlobalApprover) {
            $pendingApprovalsQuery->whereIn(
                'member_id',
                count($directReportIds) > 0 ? $directReportIds : [-1]
            );
        }

        $pendingApprovals = $pendingApprovalsQuery->get();

        $whosAway = LeaveRequest::with([
            'member.user:id,name',
            'member.department:id,name',
            'leaveType:id,name,code,color',
        ])
            ->where('org_id', $orgId)
            ->where('status', 'approved')
            ->whereDate('end_date', '>=', now()->toDateString())
            ->whereDate('start_date', '<=', now()->addDays(45)->toDateString())
            ->orderBy('start_date')
            ->get();

        $holidays = OrgHoliday::where('org_id', $orgId)
            ->orderBy('date')
            ->get();

        $canManagePolicies = $actor->hasBadge('ORG_OWNER') || $actor->hasBadge('HR_ADMIN');

        $myDuty = [
            'start_time' => $actor->duty_start_time ?? $org->default_duty_start ?? '09:00',
            'end_time' => $actor->duty_end_time ?? $org->default_duty_end ?? '18:00',
            'hours' => (float) ($actor->duty_hours ?? $org->default_duty_hours ?? 9.0),
            'is_custom' => $actor->duty_start_time !== null
                || $actor->duty_end_time !== null
                || $actor->duty_hours !== null,
        ];

        $teamDutySchedules = $canManagePolicies
            ? OrgMember::with(['user:id,name,email', 'department:id,name'])
                ->where('org_id', $orgId)
                ->where('is_active', true)
                ->orderBy('id')
                ->get()
                ->map(fn (OrgMember $m) => [
                    'id' => $m->id,
                    'name' => $m->user?->name ?? 'Member',
                    'job_title' => $m->job_title,
                    'department' => $m->department?->name,
                    'duty_start_time' => $m->duty_start_time,
                    'duty_end_time' => $m->duty_end_time,
                    'duty_hours' => $m->duty_hours,
                    'effective_start' => $m->duty_start_time ?? $org->default_duty_start ?? '09:00',
                    'effective_end' => $m->duty_end_time ?? $org->default_duty_end ?? '18:00',
                    'effective_hours' => (float) ($m->duty_hours ?? $org->default_duty_hours ?? 9.0),
                    'is_custom' => $m->duty_start_time !== null
                        || $m->duty_end_time !== null
                        || $m->duty_hours !== null,
                ])
                ->values()
            : [];

        return Inertia::render('leave/index', [
            'balances' => $balances,
            'leaveTypes' => $leaveTypes,
            'myRequests' => $myRequests,
            'pendingApprovals' => $pendingApprovals,
            'whosAway' => $whosAway,
            'holidays' => $holidays,
            'orgSchedule' => [
                'weekend_days' => $org->weekendDays(),
                'default_duty_start' => $org->default_duty_start ?? '09:00',
                'default_duty_end' => $org->default_duty_end ?? '18:00',
                'default_duty_hours' => (float) ($org->default_duty_hours ?? 9.0),
            ],
            'myDuty' => $myDuty,
            'teamDutySchedules' => $teamDutySchedules,
            'canManagePolicies' => $canManagePolicies,
            'canApprove' => $isGlobalApprover || count($directReportIds) > 0,
        ]);
    }

    public function storeRequest(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $org = $actor->organization;
        $orgId = $actor->org_id;

        $validated = $request->validate([
            'leave_type_id' => [
                'required',
                'integer',
                Rule::exists('leave_types', 'id')
                    ->where('org_id', $orgId)
                    ->where('is_active', true),
            ],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'reason' => ['nullable', 'string', 'max:500'],
            'attachment' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp,doc,docx', 'max:5120'],
        ], [
            'attachment.required' => 'Please attach a supporting document (medical slip, signed application, or proof).',
        ]);

        $start = Carbon::parse($validated['start_date'])->startOfDay();
        $end = Carbon::parse($validated['end_date'])->startOfDay();

        $daysCount = $this->calculateWorkingDays(
            $orgId,
            $org->weekendDays(),
            (bool) ($org->sandwich_leave_enabled ?? false),
            $start,
            $end
        );

        if ($daysCount <= 0) {
            throw ValidationException::withMessages([
                'start_date' => 'Selected dates fall entirely on configured weekends or company holidays.',
            ]);
        }

        $overlapExists = LeaveRequest::where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->whereIn('status', ['pending', 'approved'])
            ->whereDate('start_date', '<=', $end->toDateString())
            ->whereDate('end_date', '>=', $start->toDateString())
            ->exists();

        if ($overlapExists) {
            throw ValidationException::withMessages([
                'start_date' => 'You already have a pending or approved leave request overlapping these dates.',
            ]);
        }

        $leaveType = LeaveType::where('org_id', $orgId)->findOrFail($validated['leave_type_id']);
        $usedOrPending = (float) LeaveRequest::where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->where('leave_type_id', $leaveType->id)
            ->whereYear('start_date', $start->year)
            ->whereIn('status', ['pending', 'approved'])
            ->sum('days_count');

        $remaining = $leaveType->annual_days - $usedOrPending;
        if ($daysCount > $remaining) {
            throw ValidationException::withMessages([
                'leave_type_id' => "Insufficient {$leaveType->name} balance ({$remaining} day(s) remaining, requested {$daysCount}).",
            ]);
        }

        $uploadedFile = $request->file('attachment');
        $storedPath = $uploadedFile->store("leave-attachments/org-{$orgId}", 'public');

        LeaveRequest::create([
            'org_id' => $orgId,
            'member_id' => $actor->id,
            'leave_type_id' => $leaveType->id,
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'days_count' => $daysCount,
            'reason' => isset($validated['reason']) ? trim($validated['reason']) : null,
            'attachment_path' => $storedPath,
            'attachment_name' => $uploadedFile->getClientOriginalName(),
            'status' => 'pending',
        ]);

        return back();
    }

    public function downloadAttachment(Request $request, LeaveRequest $leaveRequest): StreamedResponse
    {
        $actor = $this->currentMember($request);
        $leaveRequest->loadMissing('member');

        abort_if($leaveRequest->org_id !== $actor->org_id, 404);

        $isAdminOrExec = $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE');
        $isDirectManager = $leaveRequest->member?->manager_id === $actor->id;

        abort_unless(
            $leaveRequest->member_id === $actor->id || $isAdminOrExec || $isDirectManager,
            403,
            'You are not authorized to view this attachment.'
        );

        /** @var \Illuminate\Filesystem\FilesystemAdapter $disk */
        $disk = Storage::disk('public');

        abort_unless(
            $leaveRequest->attachment_path && $disk->exists($leaveRequest->attachment_path),
            404,
            'Attachment file not found.'
        );

        return $disk->response(
            $leaveRequest->attachment_path,
            $leaveRequest->attachment_name ?? basename($leaveRequest->attachment_path)
        );
    }

    public function decide(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $leaveRequest->loadMissing('member');

        abort_unless(
            $this->canReviewRequest($actor, $leaveRequest),
            403,
            'You are not authorized to review this leave request.'
        );
        abort_if($leaveRequest->status !== 'pending', 422, 'Only pending leave requests can be reviewed.');

        $validated = $request->validate([
            'status' => ['required', Rule::in(['approved', 'rejected'])],
            'reviewer_note' => ['nullable', 'string', 'max:300'],
        ]);

        $leaveRequest->update([
            'status' => $validated['status'],
            'reviewed_by_member_id' => $actor->id,
            'reviewed_at' => now(),
            'reviewer_note' => isset($validated['reviewer_note']) ? trim($validated['reviewer_note']) : null,
        ]);

        return back();
    }

    public function cancel(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        $actor = $this->currentMember($request);
        abort_if($leaveRequest->org_id !== $actor->org_id, 404);

        $isAdmin = $actor->hasBadge('ORG_OWNER') || $actor->hasBadge('HR_ADMIN');
        $isOwnerOfRequest = $leaveRequest->member_id === $actor->id;

        abort_unless(
            ($isOwnerOfRequest && $leaveRequest->status === 'pending')
            || ($isAdmin && in_array($leaveRequest->status, ['pending', 'approved'], true)),
            403,
            'You cannot cancel this leave request.'
        );

        $leaveRequest->update(['status' => 'cancelled']);

        return back();
    }

    public function storeLeaveType(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizePolicyAdmin($actor);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'code' => [
                'required',
                'string',
                'max:20',
                Rule::unique('leave_types', 'code')->where('org_id', $actor->org_id),
            ],
            'annual_days' => ['required', 'integer', 'min:0', 'max:365'],
            'is_paid' => ['sometimes', 'boolean'],
            'color' => ['nullable', 'string', 'max:20'],
        ]);

        LeaveType::create([
            'org_id' => $actor->org_id,
            'name' => trim($validated['name']),
            'code' => strtoupper(trim($validated['code'])),
            'annual_days' => $validated['annual_days'],
            'is_paid' => $validated['is_paid'] ?? true,
            'color' => $validated['color'] ?? '#2563EB',
            'is_active' => true,
        ]);

        return back();
    }

    public function updateLeaveType(Request $request, LeaveType $leaveType): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizePolicyAdmin($actor);
        abort_if($leaveType->org_id !== $actor->org_id, 404);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'code' => [
                'sometimes',
                'string',
                'max:20',
                Rule::unique('leave_types', 'code')
                    ->where('org_id', $actor->org_id)
                    ->ignore($leaveType->id),
            ],
            'annual_days' => ['sometimes', 'integer', 'min:0', 'max:365'],
            'is_paid' => ['sometimes', 'boolean'],
            'color' => ['sometimes', 'string', 'max:20'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['name'])) {
            $validated['name'] = trim($validated['name']);
        }
        if (isset($validated['code'])) {
            $validated['code'] = strtoupper(trim($validated['code']));
        }

        $leaveType->update($validated);

        return back();
    }

    public function destroyLeaveType(Request $request, LeaveType $leaveType): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizePolicyAdmin($actor);
        abort_if($leaveType->org_id !== $actor->org_id, 404);

        if ($leaveType->requests()->exists()) {
            $leaveType->update(['is_active' => false]);
        } else {
            $leaveType->delete();
        }

        return back();
    }

    public function storeHoliday(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizePolicyAdmin($actor);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'date' => [
                'required',
                'date',
                Rule::unique('org_holidays', 'date')->where('org_id', $actor->org_id),
            ],
        ]);

        OrgHoliday::create([
            'org_id' => $actor->org_id,
            'name' => trim($validated['name']),
            'date' => Carbon::parse($validated['date'])->toDateString(),
            'is_recurring' => false,
        ]);

        return back();
    }

    public function updateHoliday(Request $request, OrgHoliday $holiday): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizePolicyAdmin($actor);
        abort_if($holiday->org_id !== $actor->org_id, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'date' => [
                'required',
                'date',
                Rule::unique('org_holidays', 'date')
                    ->where('org_id', $actor->org_id)
                    ->ignore($holiday->id),
            ],
        ]);

        $holiday->update([
            'name' => trim($validated['name']),
            'date' => Carbon::parse($validated['date'])->toDateString(),
        ]);

        return back();
    }

    public function destroyHoliday(Request $request, OrgHoliday $holiday): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizePolicyAdmin($actor);
        abort_if($holiday->org_id !== $actor->org_id, 404);

        $holiday->delete();

        return back();
    }

    public function loadBangladeshHolidays(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizePolicyAdmin($actor);

        $preset = [
            ['name' => 'Victory Day (বিজয় দিবস)', 'date' => '2026-12-16'],
            ['name' => 'Christmas Day (বড়দিন)', 'date' => '2026-12-25'],
            ['name' => 'Language Martyrs Day (শহীদ দিবস)', 'date' => '2027-02-21'],
            ['name' => 'Independence Day (স্বাধীনতা দিবস)', 'date' => '2027-03-26'],
            ['name' => 'Pohela Boishakh (পহেলা বৈশাখ)', 'date' => '2027-04-14'],
            ['name' => 'May Day (মে দিবস)', 'date' => '2027-05-01'],
            ['name' => 'Victory Day (বিজয় দিবস)', 'date' => '2027-12-16'],
            ['name' => 'Christmas Day (বড়দিন)', 'date' => '2027-12-25'],
        ];

        foreach ($preset as $holiday) {
            OrgHoliday::firstOrCreate(
                ['org_id' => $actor->org_id, 'date' => $holiday['date']],
                ['name' => $holiday['name'], 'is_recurring' => true]
            );
        }

        return back();
    }

    public function updateOrgSchedule(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizePolicyAdmin($actor);

        $validated = $request->validate([
            'weekend_days' => ['present', 'array', 'max:6'],
            'weekend_days.*' => ['string', Rule::in(self::VALID_WEEKDAYS)],
            'default_duty_start' => ['required', 'date_format:H:i'],
            'default_duty_end' => ['required', 'date_format:H:i'],
            'default_duty_hours' => ['nullable', 'numeric', 'min:0.5', 'max:24'],
            'sandwich_leave_enabled' => ['sometimes', 'boolean'],
        ]);

        $hours = isset($validated['default_duty_hours'])
            ? round((float) $validated['default_duty_hours'], 2)
            : $this->computeDutyHours($validated['default_duty_start'], $validated['default_duty_end']);

        $actor->organization->update([
            'weekend_days' => array_values(array_unique($validated['weekend_days'])),
            'default_duty_start' => $validated['default_duty_start'],
            'default_duty_end' => $validated['default_duty_end'],
            'default_duty_hours' => $hours,
            'sandwich_leave_enabled' => (bool) ($validated['sandwich_leave_enabled'] ?? false),
        ]);

        return back();
    }

    public function updateMemberDuty(Request $request, OrgMember $member): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizePolicyAdmin($actor);
        abort_if($member->org_id !== $actor->org_id, 404);

        $validated = $request->validate([
            'use_default' => ['sometimes', 'boolean'],
            'duty_start_time' => ['nullable', 'date_format:H:i'],
            'duty_end_time' => ['nullable', 'date_format:H:i'],
            'duty_hours' => ['nullable', 'numeric', 'min:0.5', 'max:24'],
        ]);

        if (! empty($validated['use_default'])) {
            $member->update([
                'duty_start_time' => null,
                'duty_end_time' => null,
                'duty_hours' => null,
            ]);

            return back();
        }

        if (empty($validated['duty_start_time']) || empty($validated['duty_end_time'])) {
            throw ValidationException::withMessages([
                'duty_start_time' => 'Provide both start and end times, or reset to company default.',
            ]);
        }

        $hours = isset($validated['duty_hours'])
            ? round((float) $validated['duty_hours'], 2)
            : $this->computeDutyHours($validated['duty_start_time'], $validated['duty_end_time']);

        $member->update([
            'duty_start_time' => $validated['duty_start_time'],
            'duty_end_time' => $validated['duty_end_time'],
            'duty_hours' => $hours,
        ]);

        return back();
    }
}