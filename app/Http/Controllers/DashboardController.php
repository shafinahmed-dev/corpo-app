<?php

namespace App\Http\Controllers;

use App\Models\ExpenseClaim;
use App\Models\FieldCheckin;
use App\Models\HelpDeskTicket;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Notice;
use App\Models\OfficialLetterRequest;
use App\Models\OrgHoliday;
use App\Models\OrgMember;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = $request->user();
        $org = $user?->activeOrganization;
        $orgId = $org?->id;

        $member = ($user && $orgId)
            ? OrgMember::where('org_id', $orgId)
                ->where('user_id', $user->id)
                ->where('is_active', true)
                ->first()
            : null;

        $activeMembersCount = $orgId
            ? OrgMember::where('org_id', $orgId)->where('is_active', true)->count()
            : 1;

        $todayStr = now()->toDateString();
        $monthStart = now()->startOfMonth()->toDateString();
        $monthEnd = now()->endOfMonth()->toDateString();

        $pendingLeavesCount = 0;
        $pendingExpensesCount = 0;
        $pendingExpensesAmount = 0.0;
        $pendingLettersCount = 0;
        $issuedLettersCount = 0;
        $openTicketsCount = 0;
        $checkinsTodayCount = 0;
        $checkinsMonthCount = 0;
        $latestCheckinSite = null;
        $unreadNoticesCount = 0;
        $recentNotices = [];
        $canApproveAny = false;
        $isHrOrOwner = false;
        $canManageDesk = false;

        if ($orgId && $member) {
            $isLeader = $member->hasBadge('ORG_OWNER')
                || $member->hasBadge('HR_ADMIN')
                || $member->hasBadge('EXECUTIVE');
            $isHrOrOwner = $member->hasBadge('ORG_OWNER') || $member->hasBadge('HR_ADMIN');
            $isFinance = $isLeader || $member->hasBadge('ACCOUNTS');
            $canManageDesk = $isLeader
                || $member->hasBadge('OFFICE_ADMIN')
                || $member->hasBadge('TECH_HELPER')
                || $member->hasBadge('IT_LEAD');
            $canPublishNotice = $isLeader || $member->hasBadge('OFFICE_ADMIN');

            $directReportIds = OrgMember::where('org_id', $orgId)
                ->where('manager_id', $member->id)
                ->pluck('id')
                ->all();

            $canReviewExpenses = $isFinance || count($directReportIds) > 0;
            $canApproveAny = $isLeader || $isFinance || count($directReportIds) > 0;

            // 1. Pending Leave Approvals
            $leaveApprovalQuery = LeaveRequest::where('org_id', $orgId)
                ->where('status', 'pending')
                ->where('member_id', '!=', $member->id);

            if (! $isLeader) {
                $leaveApprovalQuery->whereIn(
                    'member_id',
                    count($directReportIds) > 0 ? $directReportIds : [-1]
                );
            }
            $pendingLeavesCount = $leaveApprovalQuery->count();

            // 2. Field Check-Ins (today & this month)
            $checkinsScope = FieldCheckin::where('org_id', $orgId);
            if (! $isLeader) {
                $checkinsScope->whereIn('member_id', array_unique([$member->id, ...$directReportIds]));
            }
            $checkinsTodayCount = (clone $checkinsScope)
                ->whereDate('checked_in_at', $todayStr)
                ->count();
            $checkinsMonthCount = (clone $checkinsScope)
                ->whereDate('checked_in_at', '>=', $monthStart)
                ->count();
            $latestCheckinSite = (clone $checkinsScope)
                ->latest('checked_in_at')
                ->value('site_name');

            // 3. TA/DA Expense Claims
            if ($canReviewExpenses) {
                $expenseScope = ExpenseClaim::where('org_id', $orgId)->where('status', 'pending');
                if (! $isFinance) {
                    $expenseScope->whereIn('member_id', $directReportIds);
                }
                $pendingExpensesCount = (clone $expenseScope)->count();
                $pendingExpensesAmount = (float) (clone $expenseScope)->sum('total_amount');
            } else {
                $myPendingExpenses = ExpenseClaim::where('org_id', $orgId)
                    ->where('member_id', $member->id)
                    ->where('status', 'pending');
                $pendingExpensesCount = (clone $myPendingExpenses)->count();
                $pendingExpensesAmount = (float) (clone $myPendingExpenses)->sum('total_amount');
            }

            // 4. Official Letters
            if ($isHrOrOwner) {
                $pendingLettersCount = OfficialLetterRequest::where('org_id', $orgId)
                    ->where('status', 'pending')
                    ->count();
                $issuedLettersCount = OfficialLetterRequest::where('org_id', $orgId)
                    ->where('status', 'issued')
                    ->count();
            } else {
                $pendingLettersCount = OfficialLetterRequest::where('org_id', $orgId)
                    ->where('member_id', $member->id)
                    ->where('status', 'pending')
                    ->count();
                $issuedLettersCount = OfficialLetterRequest::where('org_id', $orgId)
                    ->where('member_id', $member->id)
                    ->where('status', 'issued')
                    ->count();
            }

            // 5. Help Desk Tickets
            if ($canManageDesk) {
                $openTicketsCount = HelpDeskTicket::where('org_id', $orgId)
                    ->whereIn('status', ['open', 'in_progress'])
                    ->count();
            } else {
                $openTicketsCount = HelpDeskTicket::where('org_id', $orgId)
                    ->where('member_id', $member->id)
                    ->whereIn('status', ['open', 'in_progress'])
                    ->count();
            }

            // 6. Visible Notices (Pinned + Latest)
            $noticesQuery = Notice::where('org_id', $orgId);
            if (! $canPublishNotice) {
                $noticesQuery->where(function ($q) use ($member) {
                    $q->whereNull('target_branch_id');
                    if ($member->branch_id) {
                        $q->orWhere('target_branch_id', $member->branch_id);
                    }
                })->where(function ($q) use ($member) {
                    $q->whereNull('target_department_id');
                    if ($member->department_id) {
                        $q->orWhere('target_department_id', $member->department_id);
                    }
                });
            }

            $unreadNoticesCount = (clone $noticesQuery)
                ->whereDoesntHave('acknowledgments', fn ($q) => $q->where('member_id', $member->id))
                ->count();

            $recentNotices = (clone $noticesQuery)
                ->with([
                    'author.user:id,name',
                    'acknowledgments' => fn ($q) => $q->where('member_id', $member->id),
                ])
                ->orderByDesc('is_pinned')
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->limit(3)
                ->get()
                ->map(fn (Notice $n) => [
                    'id' => $n->id,
                    'reference_code' => $n->reference_code,
                    'title' => $n->title,
                    'body' => str($n->body)->limit(110)->toString(),
                    'category' => $n->category,
                    'priority' => $n->priority,
                    'is_pinned' => $n->is_pinned,
                    'published_at' => $n->published_at?->toIso8601String(),
                    'author_name' => $n->author?->user?->name ?? 'Management',
                    'is_acknowledged' => $n->acknowledgments->isNotEmpty(),
                ])
                ->values()
                ->all();
        }

        // Total Action-Required Approvals for Leaders/Approvers
        $totalPendingApprovals = $canApproveAny
            ? $pendingLeavesCount
                + ($pendingExpensesCount)
                + ($isHrOrOwner ? $pendingLettersCount : 0)
            : 0;

        $awayTodayCount = $orgId
            ? LeaveRequest::where('org_id', $orgId)
                ->where('status', 'approved')
                ->whereDate('start_date', '<=', $todayStr)
                ->whereDate('end_date', '>=', $todayStr)
                ->count()
            : 0;

        $leaveBalances = [];
        if ($orgId && $member) {
            $year = now()->year;
            $types = LeaveType::where('org_id', $orgId)
                ->where('is_active', true)
                ->orderBy('id')
                ->get();

            $myRequests = LeaveRequest::where('org_id', $orgId)
                ->where('member_id', $member->id)
                ->whereYear('start_date', $year)
                ->whereIn('status', ['approved', 'pending'])
                ->get();

            $leaveBalances = $types->map(function (LeaveType $type) use ($myRequests) {
                $used = (float) $myRequests
                    ->where('leave_type_id', $type->id)
                    ->where('status', 'approved')
                    ->sum('days_count');
                $pending = (float) $myRequests
                    ->where('leave_type_id', $type->id)
                    ->where('status', 'pending')
                    ->sum('days_count');

                return [
                    'id' => $type->id,
                    'name' => $type->name,
                    'code' => $type->code,
                    'color' => $type->color,
                    'allocated' => $type->annual_days,
                    'used' => $used,
                    'pending' => $pending,
                    'remaining' => max(0, $type->annual_days - $used - $pending),
                ];
            })->values()->all();
        }

        $monthHolidays = $orgId
            ? OrgHoliday::where('org_id', $orgId)
                ->whereBetween('date', [$monthStart, $monthEnd])
                ->orderBy('date')
                ->get()
                ->map(fn (OrgHoliday $h) => [
                    'date' => $h->date->format('Y-m-d'),
                    'name' => $h->name,
                ])
                ->values()
                ->all()
            : [];

        $monthLeaves = $orgId
            ? LeaveRequest::with('member.user:id,name')
                ->where('org_id', $orgId)
                ->where('status', 'approved')
                ->whereDate('start_date', '<=', $monthEnd)
                ->whereDate('end_date', '>=', $monthStart)
                ->get()
                ->map(fn (LeaveRequest $lr) => [
                    'start_date' => $lr->start_date->format('Y-m-d'),
                    'end_date' => $lr->end_date->format('Y-m-d'),
                    'member_name' => $lr->member?->user?->name ?? 'Team Member',
                ])
                ->values()
                ->all()
            : [];

        $weekendDays = $org ? $org->weekendDays() : ['friday', 'saturday'];

        return Inertia::render('dashboard', [
            'companyName' => $org?->name ?? 'Corpo Workspace',
            'serverTime' => now()->format('h:i:s A'),
            'stats' => [
                'activeMembers' => $activeMembersCount,
                'pendingApprovals' => $totalPendingApprovals,
                'awayToday' => $awayTodayCount,
            ],
            'liveOps' => [
                'canApproveAny' => $canApproveAny,
                'isHrOrOwner' => $isHrOrOwner,
                'canManageDesk' => $canManageDesk,
                'pendingLeaves' => $pendingLeavesCount,
                'pendingExpenses' => $pendingExpensesCount,
                'pendingExpensesAmount' => $pendingExpensesAmount,
                'pendingLetters' => $pendingLettersCount,
                'issuedLetters' => $issuedLettersCount,
                'openTickets' => $openTicketsCount,
                'checkinsToday' => $checkinsTodayCount,
                'checkinsMonth' => $checkinsMonthCount,
                'latestCheckinSite' => $latestCheckinSite,
                'unreadNotices' => $unreadNoticesCount,
            ],
            'recentNotices' => $recentNotices,
            'leaveBalances' => $leaveBalances,
            'myDuty' => [
                'start_time' => $member?->duty_start_time ?? $org?->default_duty_start ?? '09:00',
                'end_time' => $member?->duty_end_time ?? $org?->default_duty_end ?? '18:00',
                'hours' => (float) ($member?->duty_hours ?? $org?->default_duty_hours ?? 9.0),
                'weekend_days' => $weekendDays,
            ],
            'calendarData' => [
                'year' => now()->year,
                'month' => now()->month,
                'monthLabel' => now()->format('F Y'),
                'daysInMonth' => now()->daysInMonth,
                'today' => now()->day,
                'firstWeekdayIndex' => now()->startOfMonth()->dayOfWeek,
                'weekendDays' => $weekendDays,
                'holidays' => $monthHolidays,
                'approvedLeaves' => $monthLeaves,
            ],
        ]);
    }
}