<?php

namespace App\Http\Controllers;

use App\Models\ExpenseClaim;
use App\Models\HelpDeskTicket;
use App\Models\LeaveRequest;
use App\Models\Notice;
use App\Models\OfficialLetterRequest;
use App\Models\OrgMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user || ! $user->active_org_id) {
            return response()->json([
                'action_count' => 0,
                'total' => 0,
                'items' => [],
            ]);
        }

        $orgId = (int) $user->active_org_id;
        $actor = OrgMember::where('org_id', $orgId)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        if (! $actor) {
            return response()->json([
                'action_count' => 0,
                'total' => 0,
                'items' => [],
            ]);
        }

        $isLeader = $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE');
        $isHrOrOwner = $actor->hasBadge('ORG_OWNER') || $actor->hasBadge('HR_ADMIN');
        $isFinance = $isLeader || $actor->hasBadge('ACCOUNTS');
        $canManageDesk = $isLeader
            || $actor->hasBadge('OFFICE_ADMIN')
            || $actor->hasBadge('TECH_HELPER')
            || $actor->hasBadge('IT_LEAD');
        $canPublishNotice = $isLeader || $actor->hasBadge('OFFICE_ADMIN');

        $directReportIds = OrgMember::where('org_id', $orgId)
            ->where('manager_id', $actor->id)
            ->pluck('id')
            ->all();

        $canReviewExpenses = $isFinance || count($directReportIds) > 0;
        $recentCutoff = now()->subDays(10);

        $items = [];

        // 1. Unacknowledged Notices (Action Needed)
        $noticesQuery = Notice::with('author.user:id,name')
            ->where('org_id', $orgId)
            ->whereDoesntHave('acknowledgments', fn ($q) => $q->where('member_id', $actor->id));

        if (! $canPublishNotice) {
            $noticesQuery->where(function ($q) use ($actor) {
                $q->whereNull('target_branch_id');
                if ($actor->branch_id) {
                    $q->orWhere('target_branch_id', $actor->branch_id);
                }
            })->where(function ($q) use ($actor) {
                $q->whereNull('target_department_id');
                if ($actor->department_id) {
                    $q->orWhere('target_department_id', $actor->department_id);
                }
            });
        }

        foreach ($noticesQuery->latest('published_at')->limit(6)->get() as $ntc) {
            $ts = $ntc->published_at ?? $ntc->created_at ?? now();
            $items[] = [
                'id' => "notice-{$ntc->id}",
                'group' => 'action',
                'type' => 'notice',
                'urgent' => $ntc->priority === 'urgent',
                'title' => $ntc->title,
                'subtitle' => 'Unread notice from ' . ($ntc->author?->user?->name ?? 'Management'),
                'badge' => $ntc->priority === 'urgent' ? 'Urgent' : ($ntc->is_pinned ? 'Pinned' : 'Notice'),
                'ref' => $ntc->reference_code,
                'href' => '/notices',
                'time_ago' => $ts->diffForHumans(),
                'timestamp' => $ts->timestamp,
            ];
        }

        // 2. Pending Leave Approvals (Action Needed for Managers/Leaders)
        $leaveApprovalQuery = LeaveRequest::with(['member.user:id,name', 'leaveType:id,name'])
            ->where('org_id', $orgId)
            ->where('status', 'pending')
            ->where('member_id', '!=', $actor->id);

        if (! $isLeader) {
            $leaveApprovalQuery->whereIn(
                'member_id',
                count($directReportIds) > 0 ? $directReportIds : [-1]
            );
        }

        foreach ($leaveApprovalQuery->latest('created_at')->limit(6)->get() as $lr) {
            $ts = $lr->created_at ?? now();
            $who = $lr->member?->user?->name ?? 'Team Member';
            $type = $lr->leaveType?->name ?? 'Leave';
            $items[] = [
                'id' => "leave-pending-{$lr->id}",
                'group' => 'action',
                'type' => 'leave',
                'urgent' => false,
                'title' => "{$who} requested {$lr->days_count}d {$type}",
                'subtitle' => ($lr->start_date?->format('d M') ?? '') . ' – ' . ($lr->end_date?->format('d M Y') ?? ''),
                'badge' => 'Approve Leave',
                'ref' => $lr->reference_code,
                'href' => '/leave?tab=approvals',
                'time_ago' => $ts->diffForHumans(),
                'timestamp' => $ts->timestamp,
            ];
        }

        // 3. Pending TA/DA Claims (Action Needed for Finance/Managers)
        if ($canReviewExpenses) {
            $expenseQuery = ExpenseClaim::with('member.user:id,name')
                ->where('org_id', $orgId)
                ->where('status', 'pending')
                ->where('member_id', '!=', $actor->id);

            if (! $isFinance) {
                $expenseQuery->whereIn('member_id', $directReportIds);
            }

            foreach ($expenseQuery->latest('created_at')->limit(6)->get() as $exp) {
                $ts = $exp->created_at ?? now();
                $who = $exp->member?->user?->name ?? 'Team Member';
                $amt = '৳' . number_format((float) $exp->total_amount, 0);
                $items[] = [
                    'id' => "expense-pending-{$exp->id}",
                    'group' => 'action',
                    'type' => 'expense',
                    'urgent' => false,
                    'title' => "{$who} submitted TA/DA ({$amt})",
                    'subtitle' => $exp->title,
                    'badge' => 'Review Claim',
                    'ref' => $exp->reference_code,
                    'href' => '/services?tab=expenses',
                    'time_ago' => $ts->diffForHumans(),
                    'timestamp' => $ts->timestamp,
                ];
            }
        }

        // 4. Pending Official Letters (Action Needed for HR/Owner)
        if ($isHrOrOwner) {
            $letters = OfficialLetterRequest::with('member.user:id,name')
                ->where('org_id', $orgId)
                ->where('status', 'pending')
                ->latest('created_at')
                ->limit(6)
                ->get();

            foreach ($letters as $ltr) {
                $ts = $ltr->created_at ?? now();
                $who = $ltr->member?->user?->name ?? 'Employee';
                $label = ucwords(str_replace('_', ' ', $ltr->letter_type));
                $items[] = [
                    'id' => "letter-pending-{$ltr->id}",
                    'group' => 'action',
                    'type' => 'letter',
                    'urgent' => false,
                    'title' => "{$who} requested {$label}",
                    'subtitle' => 'Language: ' . strtoupper($ltr->language),
                    'badge' => 'Issue Letter',
                    'ref' => $ltr->reference_code,
                    'href' => '/services?tab=letters',
                    'time_ago' => $ts->diffForHumans(),
                    'timestamp' => $ts->timestamp,
                ];
            }
        }

        // 5. Open Help Desk Tickets (Action Needed for IT/Admin/Leaders)
        if ($canManageDesk) {
            $tickets = HelpDeskTicket::with('member.user:id,name')
                ->where('org_id', $orgId)
                ->whereIn('status', ['open', 'in_progress'])
                ->where('member_id', '!=', $actor->id)
                ->latest('updated_at')
                ->limit(5)
                ->get();

            foreach ($tickets as $t) {
                $ts = $t->updated_at ?? $t->created_at ?? now();
                $who = $t->is_anonymous ? 'Anonymous' : ($t->member?->user?->name ?? 'Member');
                $items[] = [
                    'id' => "ticket-open-{$t->id}-{$t->status}",
                    'group' => 'action',
                    'type' => 'ticket',
                    'urgent' => false,
                    'title' => $t->subject,
                    'subtitle' => "From {$who} • " . ucwords(str_replace('_', ' ', $t->status)),
                    'badge' => 'Help Desk',
                    'ref' => $t->reference_code,
                    'href' => '/services?tab=tickets',
                    'time_ago' => $ts->diffForHumans(),
                    'timestamp' => $ts->timestamp,
                ];
            }
        }

        // 6. Personal Status Updates (Last 10 Days)
        $myLeaves = LeaveRequest::with('leaveType:id,name')
            ->where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->whereIn('status', ['approved', 'rejected'])
            ->where('updated_at', '>=', $recentCutoff)
            ->latest('updated_at')
            ->limit(4)
            ->get();

        foreach ($myLeaves as $lr) {
            $ts = $lr->updated_at ?? now();
            $type = $lr->leaveType?->name ?? 'Leave';
            $items[] = [
                'id' => "my-leave-{$lr->id}-{$lr->status}-{$ts->timestamp}",
                'group' => 'update',
                'type' => 'leave',
                'urgent' => false,
                'title' => "Your {$type} ({$lr->days_count}d) was {$lr->status}",
                'subtitle' => ($lr->start_date?->format('d M') ?? '') . ' – ' . ($lr->end_date?->format('d M Y') ?? ''),
                'badge' => ucfirst($lr->status),
                'ref' => $lr->reference_code,
                'href' => '/leave?tab=balances',
                'time_ago' => $ts->diffForHumans(),
                'timestamp' => $ts->timestamp,
            ];
        }

        $myExpenses = ExpenseClaim::where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->whereIn('status', ['approved', 'paid', 'rejected'])
            ->where('updated_at', '>=', $recentCutoff)
            ->latest('updated_at')
            ->limit(4)
            ->get();

        foreach ($myExpenses as $exp) {
            $ts = $exp->updated_at ?? now();
            $amt = '৳' . number_format((float) $exp->total_amount, 0);
            $items[] = [
                'id' => "my-expense-{$exp->id}-{$exp->status}-{$ts->timestamp}",
                'group' => 'update',
                'type' => 'expense',
                'urgent' => false,
                'title' => "TA/DA claim ({$amt}) marked {$exp->status}",
                'subtitle' => $exp->title,
                'badge' => ucfirst($exp->status),
                'ref' => $exp->reference_code,
                'href' => '/services?tab=expenses',
                'time_ago' => $ts->diffForHumans(),
                'timestamp' => $ts->timestamp,
            ];
        }

        $myLetters = OfficialLetterRequest::where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->whereIn('status', ['issued', 'rejected'])
            ->where('updated_at', '>=', $recentCutoff)
            ->latest('updated_at')
            ->limit(4)
            ->get();

        foreach ($myLetters as $ltr) {
            $ts = $ltr->updated_at ?? now();
            $label = ucwords(str_replace('_', ' ', $ltr->letter_type));
            $items[] = [
                'id' => "my-letter-{$ltr->id}-{$ltr->status}-{$ts->timestamp}",
                'group' => 'update',
                'type' => 'letter',
                'urgent' => false,
                'title' => "Your {$label} was {$ltr->status}",
                'subtitle' => $ltr->status === 'issued' ? 'Ready to preview & print' : 'See HR remarks',
                'badge' => ucfirst($ltr->status),
                'ref' => $ltr->reference_code,
                'href' => '/services?tab=letters',
                'time_ago' => $ts->diffForHumans(),
                'timestamp' => $ts->timestamp,
            ];
        }

        $myTickets = HelpDeskTicket::where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->whereIn('status', ['in_progress', 'resolved', 'closed'])
            ->where('updated_at', '>=', $recentCutoff)
            ->latest('updated_at')
            ->limit(4)
            ->get();

        foreach ($myTickets as $t) {
            $ts = $t->updated_at ?? now();
            $statusLabel = ucwords(str_replace('_', ' ', $t->status));
            $items[] = [
                'id' => "my-ticket-{$t->id}-{$t->status}-{$ts->timestamp}",
                'group' => 'update',
                'type' => 'ticket',
                'urgent' => false,
                'title' => "Ticket updated: {$statusLabel}",
                'subtitle' => $t->subject,
                'badge' => $statusLabel,
                'ref' => $t->reference_code,
                'href' => '/services?tab=tickets',
                'time_ago' => $ts->diffForHumans(),
                'timestamp' => $ts->timestamp,
            ];
        }

        usort($items, function (array $a, array $b) {
            if ($a['urgent'] !== $b['urgent']) {
                return $b['urgent'] <=> $a['urgent'];
            }

            return $b['timestamp'] <=> $a['timestamp'];
        });

        $actionCount = count(array_filter($items, fn (array $i) => $i['group'] === 'action'));

        return response()->json([
            'action_count' => $actionCount,
            'total' => count($items),
            'items' => array_slice($items, 0, 20),
        ]);
    }
}