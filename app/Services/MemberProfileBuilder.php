<?php

namespace App\Services;

use App\Models\ExpenseClaim;
use App\Models\FieldCheckin;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\OfficialLetterRequest;
use App\Models\OrgMember;
use Illuminate\Http\Request;

class MemberProfileBuilder
{
    /**
     * Build a role-scoped workspace profile payload for a target member.
     *
     * Confidential operational data is ONLY queried and returned if the viewer is:
     * - Viewing their own profile
     * - ORG_OWNER or HR_ADMIN
     * - The target member's Direct Manager
     *
     * @return array<string, mixed>
     */
    public function build(OrgMember $viewer, OrgMember $target): array
    {
        $target->loadMissing([
            'user:id,name,email',
            'organization:id,name,slug',
            'branch:id,name,city',
            'department:id,name',
            'manager.user:id,name',
            'directReports' => fn ($q) => $q
                ->where('is_active', true)
                ->with(['user:id,name', 'department:id,name'])
                ->orderBy('id'),
        ]);

        $isSelf = (int) $viewer->id === (int) $target->id;
        $isOwnerOrHr = $viewer->hasBadge('ORG_OWNER') || $viewer->hasBadge('HR_ADMIN');
        $isDirectManager = $target->manager_id !== null && (int) $target->manager_id === (int) $viewer->id;

        $canViewSummary = $isSelf || $isOwnerOrHr || $isDirectManager;
        $accessLabel = $isSelf
            ? 'Your Personal Summary'
            : ($isOwnerOrHr
                ? 'Management View'
                : ($isDirectManager ? 'Direct Manager View' : 'Public Workspace Profile'));

        $name = $target->user?->name ?? 'Team Member';
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        $initials = count($parts) >= 2
            ? mb_strtoupper(mb_substr($parts[0], 0, 1) . mb_substr(end($parts), 0, 1))
            : mb_strtoupper(mb_substr($name, 0, 2));

        $tenureLabel = null;
        if ($target->joined_at) {
            if ($target->joined_at->isFuture()) {
                $tenureLabel = 'Starts ' . $target->joined_at->format('d M Y');
            } else {
                $diff = $target->joined_at->diff(now());
                $segments = [];
                if ($diff->y > 0) {
                    $segments[] = $diff->y . ($diff->y === 1 ? ' yr' : ' yrs');
                }
                if ($diff->m > 0) {
                    $segments[] = $diff->m . ($diff->m === 1 ? ' mo' : ' mos');
                }
                if ($diff->y === 0 && ($diff->d > 0 || count($segments) === 0)) {
                    $segments[] = $diff->d . ($diff->d === 1 ? ' day' : ' days');
                }
                $tenureLabel = 'With company: ' . implode(', ', $segments);
            }
        }

        $dutyStart = $target->duty_start_time ? substr((string) $target->duty_start_time, 0, 5) : '09:00';
        $dutyEnd = $target->duty_end_time ? substr((string) $target->duty_end_time, 0, 5) : '18:00';

        $publicProfile = [
            'id' => $target->id,
            'name' => $name,
            'email' => $target->user?->email ?? '',
            'initials' => $initials,
            'job_title' => $target->job_title ?: 'Team Member',
            'department' => $target->department?->name ?? null,
            'branch' => $target->branch?->name ?? null,
            'branch_city' => $target->branch?->city ?? null,
            'joined_at' => $target->joined_at?->format('Y-m-d'),
            'joined_formatted' => $target->joined_at?->format('d/F/Y'),
            'tenure_label' => $tenureLabel,
            'duty_schedule' => "{$dutyStart}–{$dutyEnd}",
            'duty_hours' => (float) ($target->duty_hours ?? 9),
            'badges' => array_values($target->badges ?? []),
            'is_active' => (bool) $target->is_active,
            'manager' => $target->manager ? [
                'id' => $target->manager->id,
                'name' => $target->manager->user?->name ?? 'Manager',
                'job_title' => $target->manager->job_title ?: 'Manager',
            ] : null,
            'direct_reports' => $target->directReports->map(fn (OrgMember $rep) => [
                'id' => $rep->id,
                'name' => $rep->user?->name ?? 'Team Member',
                'job_title' => $rep->job_title ?: 'Member',
                'department' => $rep->department?->name ?? null,
            ])->values()->all(),
        ];

        $summary = null;

        if ($canViewSummary) {
            $orgId = (int) $target->org_id;
            $yearStart = now()->startOfYear()->toDateString();
            $yearEnd = now()->endOfYear()->toDateString();
            $monthStart = now()->startOfMonth();
            $monthEnd = now()->endOfMonth();

            // 1. Leave Balances (Current Year) & Recent Requests
            $leaveTypes = LeaveType::where('org_id', $orgId)
                ->where('is_active', true)
                ->orderBy('id')
                ->get();

            $yearLeaves = LeaveRequest::where('org_id', $orgId)
                ->where('member_id', $target->id)
                ->whereDate('start_date', '<=', $yearEnd)
                ->whereDate('end_date', '>=', $yearStart)
                ->whereIn('status', ['approved', 'pending'])
                ->get();

            $leaveBalances = $leaveTypes->map(function (LeaveType $type) use ($yearLeaves) {
                $forType = $yearLeaves->where('leave_type_id', $type->id);
                $used = (float) $forType->where('status', 'approved')->sum('days_count');
                $pending = (float) $forType->where('status', 'pending')->sum('days_count');
                $allocated = (int) $type->annual_days;

                return [
                    'id' => $type->id,
                    'name' => $type->name,
                    'code' => $type->code,
                    'color' => $type->color ?: '#4E92A6',
                    'is_paid' => (bool) $type->is_paid,
                    'allocated' => $allocated,
                    'used' => $used,
                    'pending' => $pending,
                    'remaining' => max(0, $allocated - $used),
                ];
            })->values()->all();

            $recentLeaves = LeaveRequest::with('leaveType:id,name,color')
                ->where('org_id', $orgId)
                ->where('member_id', $target->id)
                ->latest('created_at')
                ->limit(5)
                ->get()
                ->map(fn (LeaveRequest $lr) => [
                    'id' => $lr->id,
                    'reference_code' => $lr->reference_code,
                    'leave_type' => $lr->leaveType?->name ?? 'Leave',
                    'leave_color' => $lr->leaveType?->color ?? '#4E92A6',
                    'start_date' => $lr->start_date?->format('d M Y'),
                    'end_date' => $lr->end_date?->format('d M Y'),
                    'days_count' => (float) $lr->days_count,
                    'status' => $lr->status,
                    'reason' => $lr->reason,
                ])
                ->values()
                ->all();

            // 2. TA/DA Expense Claims
            $allExpenses = ExpenseClaim::where('org_id', $orgId)
                ->where('member_id', $target->id)
                ->orderByDesc('claim_date')
                ->orderByDesc('id')
                ->get();

            $monthExpenses = $allExpenses->filter(
                fn (ExpenseClaim $e) => $e->claim_date
                    && $e->claim_date->between($monthStart->copy()->startOfDay(), $monthEnd->copy()->endOfDay())
            );

            $ytdExpenses = $allExpenses->filter(
                fn (ExpenseClaim $e) => $e->claim_date && $e->claim_date->year === now()->year
            );

            $expenseStats = [
                'this_month_approved_bdt' => (float) $monthExpenses->whereIn('status', ['approved', 'paid'])->sum('total_amount'),
                'this_month_pending_bdt' => (float) $monthExpenses->where('status', 'pending')->sum('total_amount'),
                'ytd_approved_bdt' => (float) $ytdExpenses->whereIn('status', ['approved', 'paid'])->sum('total_amount'),
                'total_claims_count' => $allExpenses->count(),
            ];

            $recentExpenses = $allExpenses->take(5)->map(fn (ExpenseClaim $e) => [
                'id' => $e->id,
                'reference_code' => $e->reference_code,
                'claim_date' => $e->claim_date?->format('d M Y'),
                'title' => $e->title,
                'total_amount' => (float) $e->total_amount,
                'status' => $e->status,
            ])->values()->all();

            // 3. Field Site Check-Ins
            $allCheckins = FieldCheckin::where('org_id', $orgId)
                ->where('member_id', $target->id)
                ->orderByDesc('checked_in_at')
                ->orderByDesc('id')
                ->get();

            $monthCheckins = $allCheckins->filter(
                fn (FieldCheckin $c) => $c->checked_in_at && $c->checked_in_at->between($monthStart, $monthEnd)
            );

            $uniqueSites = $allCheckins
                ->pluck('site_name')
                ->filter()
                ->map(fn ($s) => mb_strtolower(trim((string) $s)))
                ->unique()
                ->count();

            $checkinStats = [
                'this_month_count' => $monthCheckins->count(),
                'total_count' => $allCheckins->count(),
                'unique_sites_count' => $uniqueSites,
            ];

            $recentCheckins = $allCheckins->take(5)->map(fn (FieldCheckin $c) => [
                'id' => $c->id,
                'reference_code' => $c->reference_code,
                'checked_in_at' => $c->checked_in_at?->format('d M Y • h:i A'),
                'site_name' => $c->site_name,
                'purpose' => $c->purpose,
                'location_label' => $c->location_label,
                'has_gps' => $c->latitude !== null && $c->longitude !== null,
                'has_photo' => ! empty($c->photo_path),
            ])->values()->all();

            // 4. Official Letters
            $allLetters = OfficialLetterRequest::where('org_id', $orgId)
                ->where('member_id', $target->id)
                ->latest('created_at')
                ->get();

            $letterStats = [
                'issued_count' => $allLetters->where('status', 'issued')->count(),
                'pending_count' => $allLetters->where('status', 'pending')->count(),
                'total_count' => $allLetters->count(),
            ];

            $recentLetters = $allLetters->take(5)->map(fn (OfficialLetterRequest $l) => [
                'id' => $l->id,
                'reference_code' => $l->reference_code,
                'letter_type' => ucwords(str_replace('_', ' ', (string) $l->letter_type)),
                'language' => strtoupper((string) $l->language),
                'status' => $l->status,
                'date_label' => ($l->issued_at ?? $l->created_at)?->format('d M Y'),
            ])->values()->all();

            $summary = [
                'leave_balances' => $leaveBalances,
                'total_leave_remaining' => (float) collect($leaveBalances)->sum('remaining'),
                'total_leave_allocated' => (int) collect($leaveBalances)->sum('allocated'),
                'recent_leaves' => $recentLeaves,
                'expense_stats' => $expenseStats,
                'recent_expenses' => $recentExpenses,
                'checkin_stats' => $checkinStats,
                'recent_checkins' => $recentCheckins,
                'letter_stats' => $letterStats,
                'recent_letters' => $recentLetters,
                'report_href' => $isSelf ? '/reports?member_id=me' : "/reports?member_id={$target->id}",
            ];
        }

        return [
            'member' => $publicProfile,
            'is_self' => $isSelf,
            'can_view_summary' => $canViewSummary,
            'can_manage_member' => $isOwnerOrHr,
            'access_label' => $accessLabel,
            'summary' => $summary,
        ];
    }

    public function letMeBuildForRequest(Request $request): ?array
    {
        $user = $request->user();
        if (! $user || ! $user->active_org_id) {
            return null;
        }
        $member = OrgMember::where('org_id', (int) $user->active_org_id)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        return $member ? $this->build($member, $member) : null;
    }
}