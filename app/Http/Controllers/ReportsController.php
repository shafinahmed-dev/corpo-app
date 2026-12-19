<?php

namespace App\Http\Controllers;

use App\Models\ExpenseClaim;
use App\Models\FieldCheckin;
use App\Models\HelpDeskTicket;
use App\Models\LeaveRequest;
use App\Models\OfficialLetterRequest;
use App\Models\OrgMember;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportsController extends Controller
{
    /**
     * Resolve active member, selected month bounds, and role-based member scope.
     *
     * @return array<string, mixed>
     */
    private function resolveContext(Request $request): array
    {
        $user = $request->user();
        abort_unless($user && $user->active_org_id, 403, 'No active workspace selected.');

        $org = $user->activeOrganization;
        $orgId = (int) $user->active_org_id;

        $actor = OrgMember::with(['user:id,name', 'department:id,name'])
            ->where('org_id', $orgId)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        abort_unless($actor, 403, 'You are not an active member of this workspace.');

        $monthParam = trim((string) $request->query('month', now()->format('Y-m')));
        if (! preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $monthParam)) {
            $monthParam = now()->format('Y-m');
        }

        $monthStart = Carbon::createFromFormat('Y-m-d', "{$monthParam}-01")->startOfDay();
        $monthEnd = $monthStart->copy()->endOfMonth()->endOfDay();

        $isFullReporter = $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE')
            || $actor->hasBadge('ACCOUNTS');

        $canManageDesk = $isFullReporter
            || $actor->hasBadge('OFFICE_ADMIN')
            || $actor->hasBadge('TECH_HELPER')
            || $actor->hasBadge('IT_LEAD');

        $directReportIds = OrgMember::where('org_id', $orgId)
            ->where('manager_id', $actor->id)
            ->pluck('id')
            ->all();

        $allowedMemberIds = null; // null = entire org
        $scopeLabel = 'Full Workspace';

        if (! $isFullReporter) {
            if (count($directReportIds) > 0) {
                $allowedMemberIds = array_values(array_unique([$actor->id, ...$directReportIds]));
                $scopeLabel = 'My Team & Direct Reports';
            } else {
                $allowedMemberIds = [$actor->id];
                $scopeLabel = 'My Personal Activity';
            }
        }

        // Fetch selectable members within the base scope if user can view more than just themselves
        $baseMembersQuery = OrgMember::with(['user:id,name'])
            ->where('org_id', $orgId)
            ->where('is_active', true)
            ->orderBy('id');

        if ($allowedMemberIds !== null) {
            $baseMembersQuery->whereIn('id', $allowedMemberIds);
        }
        $baseMembers = $baseMembersQuery->get();

        $selectableMembers = $baseMembers->map(fn ($m) => [
            'id' => $m->id,
            'name' => $m->user?->name ?? 'Member',
        ])->values()->all();

        $selectedMemberParam = trim((string) $request->query('member_id', 'all'));
        $selectedMember = 'all';

        if ($allowedMemberIds !== null && count($allowedMemberIds) === 1) {
            $selectedMember = 'me';
        } elseif ($selectedMemberParam === 'me') {
            $allowedMemberIds = [$actor->id];
            $selectedMember = 'me';
            $scopeLabel = 'Only Me (' . ($actor->user?->name ?? 'My Activity') . ')';
        } elseif (ctype_digit($selectedMemberParam)) {
            $targetId = (int) $selectedMemberParam;
            $matched = collect($selectableMembers)->firstWhere('id', $targetId);
            if ($matched) {
                $allowedMemberIds = [$targetId];
                $selectedMember = (string) $targetId;
                $scopeLabel = $matched['name'] . ' (Individual)';
            }
        }

        return [
            'org' => $org,
            'orgId' => $orgId,
            'actor' => $actor,
            'month' => $monthParam,
            'monthLabel' => $monthStart->format('F Y'),
            'monthStart' => $monthStart,
            'monthEnd' => $monthEnd,
            'isFullReporter' => $isFullReporter,
            'canManageDesk' => $canManageDesk,
            'allowedMemberIds' => $allowedMemberIds,
            'scopeLabel' => $scopeLabel,
            'selectedMember' => $selectedMember,
            'canFilterMembers' => count($selectableMembers) > 1,
            'selectableMembers' => $selectableMembers,
        ];
    }

    /**
     * Fetch all monthly records within the resolved role scope.
     *
     * @return array<string, Collection>
     */
    private function loadMonthlyData(array $ctx): array
    {
        $orgId = $ctx['orgId'];
        $startDate = $ctx['monthStart']->toDateString();
        $endDate = $ctx['monthEnd']->toDateString();
        $allowedIds = $ctx['allowedMemberIds'];

        $membersQuery = OrgMember::with(['user:id,name,email', 'department:id,name', 'branch:id,name'])
            ->where('org_id', $orgId)
            ->where('is_active', true)
            ->orderBy('id');

        if ($allowedIds !== null) {
            $membersQuery->whereIn('id', $allowedIds);
        }
        $members = $membersQuery->get();

        $expensesQuery = ExpenseClaim::with(['member.user:id,name', 'member.department:id,name'])
            ->where('org_id', $orgId)
            ->whereDate('claim_date', '>=', $startDate)
            ->whereDate('claim_date', '<=', $endDate)
            ->orderByDesc('claim_date')
            ->orderByDesc('id');

        if ($allowedIds !== null) {
            $expensesQuery->whereIn('member_id', $allowedIds);
        }
        $expenses = $expensesQuery->get();

        $leavesQuery = LeaveRequest::with(['member.user:id,name', 'member.department:id,name', 'leaveType:id,name,code,color'])
            ->where('org_id', $orgId)
            ->whereDate('start_date', '<=', $endDate)
            ->whereDate('end_date', '>=', $startDate)
            ->orderByDesc('start_date')
            ->orderByDesc('id');

        if ($allowedIds !== null) {
            $leavesQuery->whereIn('member_id', $allowedIds);
        }
        $leaves = $leavesQuery->get();

        $checkinsQuery = FieldCheckin::with(['member.user:id,name', 'member.department:id,name'])
            ->where('org_id', $orgId)
            ->whereBetween('checked_in_at', [$ctx['monthStart'], $ctx['monthEnd']])
            ->orderByDesc('checked_in_at')
            ->orderByDesc('id');

        if ($allowedIds !== null) {
            $checkinsQuery->whereIn('member_id', $allowedIds);
        }
        $checkins = $checkinsQuery->get();

        $lettersQuery = OfficialLetterRequest::with(['member.user:id,name'])
            ->where('org_id', $orgId)
            ->whereBetween('created_at', [$ctx['monthStart'], $ctx['monthEnd']])
            ->orderByDesc('id');

        if ($allowedIds !== null) {
            $lettersQuery->whereIn('member_id', $allowedIds);
        }
        $letters = $lettersQuery->get();

        $ticketsQuery = HelpDeskTicket::where('org_id', $orgId)
            ->whereBetween('created_at', [$ctx['monthStart'], $ctx['monthEnd']]);

        if (! $ctx['canManageDesk']) {
            $ticketsQuery->where('member_id', $ctx['actor']->id);
        }
        $tickets = $ticketsQuery->get();

        return compact('members', 'expenses', 'leaves', 'checkins', 'letters', 'tickets');
    }

    private function buildEmployeeRollup(array $data): array
    {
        return $data['members']->map(function (OrgMember $member) use ($data) {
            $myExpenses = $data['expenses']->where('member_id', $member->id);
            $myLeaves = $data['leaves']->where('member_id', $member->id);
            $myCheckins = $data['checkins']->where('member_id', $member->id);
            $myLetters = $data['letters']->where('member_id', $member->id);

            $approvedExpenseBdt = (float) $myExpenses
                ->whereIn('status', ['approved', 'paid'])
                ->sum('total_amount');
            $pendingExpenseBdt = (float) $myExpenses
                ->where('status', 'pending')
                ->sum('total_amount');

            return [
                'member_id' => $member->id,
                'name' => $member->user?->name ?? 'Team Member',
                'job_title' => $member->job_title ?? '',
                'department' => $member->department?->name ?? 'General',
                'branch' => $member->branch?->name ?? 'Main',
                'leave_days_approved' => (float) $myLeaves->where('status', 'approved')->sum('days_count'),
                'leave_requests_pending' => $myLeaves->where('status', 'pending')->count(),
                'expense_count' => $myExpenses->count(),
                'expense_approved_bdt' => $approvedExpenseBdt,
                'expense_pending_bdt' => $pendingExpenseBdt,
                'checkins_count' => $myCheckins->count(),
                'letters_issued' => $myLetters->where('status', 'issued')->count(),
            ];
        })->values()->all();
    }

    private function formatItemsSummary(mixed $items): string
    {
        if (! is_array($items) || count($items) === 0) {
            return '';
        }

        return collect($items)->map(function ($item) {
            if (! is_array($item)) {
                return (string) $item;
            }
            $label = $item['label'] ?? $item['category'] ?? $item['description'] ?? 'Item';
            $amount = isset($item['amount']) ? (float) $item['amount'] : 0;

            return trim("{$label}: {$amount}");
        })->implode(' | ');
    }

    private function csvCell(mixed $value): string
    {
        $str = (string) ($value ?? '');
        if ($str !== '' && in_array($str[0], ['=', '+', '-', '@'], true)) {
            return "'" . $str;
        }

        return $str;
    }

    public function index(Request $request): Response
    {
        $ctx = $this->resolveContext($request);
        $data = $this->loadMonthlyData($ctx);
        $rollup = $this->buildEmployeeRollup($data);

        $approvedPaidBdt = (float) $data['expenses']
            ->whereIn('status', ['approved', 'paid'])
            ->sum('total_amount');
        $pendingBdt = (float) $data['expenses']
            ->where('status', 'pending')
            ->sum('total_amount');
        $approvedLeaveDays = (float) $data['leaves']
            ->where('status', 'approved')
            ->sum('days_count');
        $pendingLeavesCount = $data['leaves']->where('status', 'pending')->count();
        $uniqueSites = $data['checkins']
            ->pluck('site_name')
            ->filter()
            ->map(fn ($s) => mb_strtolower(trim((string) $s)))
            ->unique()
            ->count();

        return Inertia::render('reports/index', [
            'companyName' => $ctx['org']?->name ?? 'Corpo Workspace',
            'month' => $ctx['month'],
            'monthLabel' => $ctx['monthLabel'],
            'scopeLabel' => $ctx['scopeLabel'],
            'isFullReporter' => $ctx['isFullReporter'],
            'selectedMember' => $ctx['selectedMember'],
            'canFilterMembers' => $ctx['canFilterMembers'],
            'selectableMembers' => $ctx['selectableMembers'],
            'summary' => [
                'membersCount' => $data['members']->count(),
                'expensesCount' => $data['expenses']->count(),
                'expensesApprovedBdt' => $approvedPaidBdt,
                'expensesPendingBdt' => $pendingBdt,
                'leaveDaysApproved' => $approvedLeaveDays,
                'leavesCount' => $data['leaves']->count(),
                'leavesPendingCount' => $pendingLeavesCount,
                'checkinsCount' => $data['checkins']->count(),
                'uniqueSitesCount' => $uniqueSites,
                'lettersTotal' => $data['letters']->count(),
                'lettersIssued' => $data['letters']->where('status', 'issued')->count(),
                'ticketsTotal' => $data['tickets']->count(),
                'ticketsResolved' => $data['tickets']->whereIn('status', ['resolved', 'closed'])->count(),
            ],
            'employeeRollup' => $rollup,
            'expenses' => $data['expenses']->map(fn (ExpenseClaim $e) => [
                'id' => $e->id,
                'reference_code' => $e->reference_code,
                'claim_date' => $e->claim_date?->format('Y-m-d'),
                'member_name' => $e->member?->user?->name ?? 'Team Member',
                'department' => $e->member?->department?->name ?? 'General',
                'title' => $e->title,
                'items_summary' => $this->formatItemsSummary($e->items),
                'total_amount' => (float) $e->total_amount,
                'status' => $e->status,
                'reviewer_note' => $e->reviewer_note,
            ])->values()->all(),
            'leaves' => $data['leaves']->map(fn (LeaveRequest $lr) => [
                'id' => $lr->id,
                'reference_code' => $lr->reference_code,
                'member_name' => $lr->member?->user?->name ?? 'Team Member',
                'department' => $lr->member?->department?->name ?? 'General',
                'leave_type' => $lr->leaveType?->name ?? 'Leave',
                'leave_color' => $lr->leaveType?->color ?? '#4E92A6',
                'start_date' => $lr->start_date?->format('Y-m-d'),
                'end_date' => $lr->end_date?->format('Y-m-d'),
                'days_count' => (float) $lr->days_count,
                'status' => $lr->status,
                'reason' => $lr->reason,
            ])->values()->all(),
            'checkins' => $data['checkins']->map(fn (FieldCheckin $c) => [
                'id' => $c->id,
                'reference_code' => $c->reference_code,
                'checked_in_at' => $c->checked_in_at?->format('Y-m-d h:i A'),
                'member_name' => $c->member?->user?->name ?? 'Team Member',
                'department' => $c->member?->department?->name ?? 'General',
                'site_name' => $c->site_name,
                'purpose' => $c->purpose,
                'location_label' => $c->location_label,
                'has_gps' => $c->latitude !== null && $c->longitude !== null,
                'has_photo' => ! empty($c->photo_path),
            ])->values()->all(),
        ]);
    }

    public function export(Request $request, string $dataset): StreamedResponse
    {
        abort_unless(
            in_array($dataset, ['summary', 'expenses', 'leave', 'checkins'], true),
            404,
            'Unknown export dataset.'
        );

        $ctx = $this->resolveContext($request);
        $data = $this->loadMonthlyData($ctx);

        $slug = $ctx['org']?->slug ?: 'workspace';
        $memberSuffix = '';
        if ($ctx['selectedMember'] === 'me') {
            $memberSuffix = '-me';
        } elseif ($ctx['selectedMember'] !== 'all') {
            $memberSuffix = "-member-{$ctx['selectedMember']}";
        }
        $filename = "{$slug}-{$dataset}-{$ctx['month']}{$memberSuffix}.csv";

        return response()->streamDownload(function () use ($dataset, $data) {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }

            // UTF-8 BOM so Microsoft Excel opens বাংলা & ৳ characters cleanly
            fwrite($out, "\xEF\xBB\xBF");

            if ($dataset === 'summary') {
                fputcsv($out, [
                    'Employee',
                    'Job Title',
                    'Department',
                    'Branch',
                    'Approved Leave Days',
                    'Pending Leave Requests',
                    'TA/DA Claims Count',
                    'Approved/Paid TA/DA (BDT)',
                    'Pending TA/DA (BDT)',
                    'Field Site Check-Ins',
                    'Official Letters Issued',
                ]);

                foreach ($this->buildEmployeeRollup($data) as $row) {
                    fputcsv($out, [
                        $this->csvCell($row['name']),
                        $this->csvCell($row['job_title']),
                        $this->csvCell($row['department']),
                        $this->csvCell($row['branch']),
                        $row['leave_days_approved'],
                        $row['leave_requests_pending'],
                        $row['expense_count'],
                        number_format($row['expense_approved_bdt'], 2, '.', ''),
                        number_format($row['expense_pending_bdt'], 2, '.', ''),
                        $row['checkins_count'],
                        $row['letters_issued'],
                    ]);
                }
            } elseif ($dataset === 'expenses') {
                fputcsv($out, [
                    'Reference ID',
                    'Claim Date',
                    'Employee',
                    'Department',
                    'Title',
                    'Itemized Breakdown',
                    'Total (BDT)',
                    'Status',
                    'Receipt Attached',
                    'Reviewer Note',
                ]);

                foreach ($data['expenses'] as $exp) {
                    fputcsv($out, [
                        $this->csvCell($exp->reference_code),
                        $exp->claim_date?->format('Y-m-d') ?? '',
                        $this->csvCell($exp->member?->user?->name ?? 'Team Member'),
                        $this->csvCell($exp->member?->department?->name ?? 'General'),
                        $this->csvCell($exp->title),
                        $this->csvCell($this->formatItemsSummary($exp->items)),
                        number_format((float) $exp->total_amount, 2, '.', ''),
                        ucfirst((string) $exp->status),
                        $exp->receipt_path ? 'Yes' : 'No',
                        $this->csvCell($exp->reviewer_note ?? ''),
                    ]);
                }
            } elseif ($dataset === 'leave') {
                fputcsv($out, [
                    'Reference ID',
                    'Employee',
                    'Department',
                    'Leave Type',
                    'Start Date',
                    'End Date',
                    'Days',
                    'Status',
                    'Reason',
                    'Reviewer Note',
                ]);

                foreach ($data['leaves'] as $lr) {
                    fputcsv($out, [
                        $this->csvCell($lr->reference_code),
                        $this->csvCell($lr->member?->user?->name ?? 'Team Member'),
                        $this->csvCell($lr->member?->department?->name ?? 'General'),
                        $this->csvCell($lr->leaveType?->name ?? 'Leave'),
                        $lr->start_date?->format('Y-m-d') ?? '',
                        $lr->end_date?->format('Y-m-d') ?? '',
                        $lr->days_count,
                        ucfirst((string) $lr->status),
                        $this->csvCell($lr->reason ?? ''),
                        $this->csvCell($lr->reviewer_note ?? ''),
                    ]);
                }
            } elseif ($dataset === 'checkins') {
                fputcsv($out, [
                    'Reference ID',
                    'Checked In At',
                    'Employee',
                    'Department',
                    'Site Name',
                    'Purpose',
                    'Location Label',
                    'Latitude',
                    'Longitude',
                    'Accuracy (m)',
                    'Photo Attached',
                ]);

                foreach ($data['checkins'] as $c) {
                    fputcsv($out, [
                        $this->csvCell($c->reference_code),
                        $c->checked_in_at?->format('Y-m-d H:i:s') ?? '',
                        $this->csvCell($c->member?->user?->name ?? 'Team Member'),
                        $this->csvCell($c->member?->department?->name ?? 'General'),
                        $this->csvCell($c->site_name),
                        $this->csvCell($c->purpose ?? ''),
                        $this->csvCell($c->location_label ?? ''),
                        $c->latitude ?? '',
                        $c->longitude ?? '',
                        $c->accuracy_meters ?? '',
                        $c->photo_path ? 'Yes' : 'No',
                    ]);
                }
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}