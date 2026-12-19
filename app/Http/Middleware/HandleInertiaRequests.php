<?php

namespace App\Http\Middleware;

use App\Models\Notice;
use App\Models\ExpenseClaim;
use App\Models\FieldCheckin;
use App\Models\HelpDeskTicket;
use App\Models\LeaveRequest;
use App\Models\OfficialLetterRequest;
use App\Models\OrgMember;
use App\Services\MemberProfileBuilder;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'auth' => [
                'user' => $request->user(),
            ],
            'activeOrg' => fn () => $request->user()?->activeOrganization,
            'activeMember' => fn () => $request->user() && $request->user()->active_org_id
                ? OrgMember::where('org_id', $request->user()->active_org_id)
                    ->where('user_id', $request->user()->id)
                    ->first()
                : null,
            'memberProfile' => fn () => app(MemberProfileBuilder::class)->letMeBuildForRequest($request),
            'notifications' => fn () => $this->buildNotifications($request),
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function buildNotifications(Request $request): array
    {
        $user = $request->user();
        if (! $user || ! $user->active_org_id) {
            return [];
        }

        try {
            $orgId = (int) $user->active_org_id;
            $member = OrgMember::where('org_id', $orgId)
                ->where('user_id', $user->id)
                ->where('is_active', true)
                ->first();

            if (! $member) {
                return [];
            }

            $items = [];
            $isLeader = $member->hasBadge('ORG_OWNER')
                || $member->hasBadge('HR_ADMIN')
                || $member->hasBadge('EXECUTIVE');
            $isFinance = $isLeader || $member->hasBadge('ACCOUNTS');
            $isDesk = $isLeader
                || $member->hasBadge('OFFICE_ADMIN')
                || $member->hasBadge('IT_LEAD')
                || $member->hasBadge('TECH_HELPER');

            // 1. Leave requests
            if ($isLeader) {
                $pendingLeaves = LeaveRequest::with(['member.user:id,name', 'leaveType:id,name'])
                    ->where('org_id', $orgId)
                    ->where('status', 'pending')
                    ->where('member_id', '!=', $member->id)
                    ->latest('id')
                    ->limit(5)
                    ->get();

                foreach ($pendingLeaves as $lr) {
                    $who = $lr->member?->user?->name ?? 'Team Member';
                    $type = $lr->leaveType?->name ?? 'Leave';
                    $items[] = [
                        'id' => "leave-pending-{$lr->id}",
                        'ref' => $lr->reference_code,
                        'category' => 'Leave',
                        'title' => "{$who} requested {$type} ({$lr->days_count}d)",
                        'subtitle' => 'Awaiting leave approval',
                        'href' => '/leave',
                        'time' => $lr->created_at?->diffForHumans() ?? 'Recently',
                        'isActionRequired' => true,
                    ];
                }
            } else {
                $myLeaves = LeaveRequest::with('leaveType:id,name')
                    ->where('org_id', $orgId)
                    ->where('member_id', $member->id)
                    ->latest('updated_at')
                    ->limit(3)
                    ->get();

                foreach ($myLeaves as $lr) {
                    $type = $lr->leaveType?->name ?? 'Leave';
                    $items[] = [
                        'id' => "my-leave-{$lr->id}-{$lr->status}",
                        'ref' => $lr->reference_code,
                        'category' => 'Leave',
                        'title' => "{$type} ({$lr->days_count}d) — " . ucfirst($lr->status),
                        'subtitle' => $lr->reviewer_note ?: 'Leave request status',
                        'href' => '/leave',
                        'time' => $lr->updated_at?->diffForHumans() ?? 'Recently',
                        'isActionRequired' => false,
                    ];
                }
            }

            // 2. TA/DA Expense Claims
            if ($isFinance) {
                $pendingClaims = ExpenseClaim::with('member.user:id,name')
                    ->where('org_id', $orgId)
                    ->where('status', 'pending')
                    ->latest('id')
                    ->limit(5)
                    ->get();

                foreach ($pendingClaims as $claim) {
                    $who = $claim->member?->user?->name ?? 'Team Member';
                    $items[] = [
                        'id' => "claim-pending-{$claim->id}",
                        'ref' => $claim->reference_code,
                        'category' => 'TA/DA',
                        'title' => "{$who} submitted ৳" . number_format($claim->total_amount, 0) . ' claim',
                        'subtitle' => $claim->title,
                        'href' => '/services',
                        'time' => $claim->created_at?->diffForHumans() ?? 'Recently',
                        'isActionRequired' => true,
                    ];
                }
            } else {
                $myClaims = ExpenseClaim::where('org_id', $orgId)
                    ->where('member_id', $member->id)
                    ->latest('updated_at')
                    ->limit(3)
                    ->get();

                foreach ($myClaims as $claim) {
                    $items[] = [
                        'id' => "my-claim-{$claim->id}-{$claim->status}",
                        'ref' => $claim->reference_code,
                        'category' => 'TA/DA',
                        'title' => "{$claim->title} — " . ucfirst($claim->status),
                        'subtitle' => '৳' . number_format($claim->total_amount, 0) . ' BDT',
                        'href' => '/services',
                        'time' => $claim->updated_at?->diffForHumans() ?? 'Recently',
                        'isActionRequired' => false,
                    ];
                }
            }

            // 3. Official Letters
            if ($isLeader) {
                $pendingLetters = OfficialLetterRequest::with('member.user:id,name')
                    ->where('org_id', $orgId)
                    ->where('status', 'pending')
                    ->latest('id')
                    ->limit(5)
                    ->get();

                foreach ($pendingLetters as $ltr) {
                    $who = $ltr->member?->user?->name ?? 'Employee';
                    $items[] = [
                        'id' => "letter-pending-{$ltr->id}",
                        'ref' => $ltr->reference_code,
                        'category' => 'Letter',
                        'title' => "{$who} requested an official letter",
                        'subtitle' => strtoupper($ltr->language) . ' • ' . str_replace('_', ' ', $ltr->letter_type),
                        'href' => '/services',
                        'time' => $ltr->created_at?->diffForHumans() ?? 'Recently',
                        'isActionRequired' => true,
                    ];
                }
            } else {
                $myLetters = OfficialLetterRequest::where('org_id', $orgId)
                    ->where('member_id', $member->id)
                    ->latest('updated_at')
                    ->limit(3)
                    ->get();

                foreach ($myLetters as $ltr) {
                    $items[] = [
                        'id' => "my-letter-{$ltr->id}-{$ltr->status}",
                        'ref' => $ltr->reference_code,
                        'category' => 'Letter',
                        'title' => 'Official Letter — ' . ucfirst($ltr->status),
                        'subtitle' => str_replace('_', ' ', $ltr->letter_type),
                        'href' => '/services',
                        'time' => $ltr->updated_at?->diffForHumans() ?? 'Recently',
                        'isActionRequired' => false,
                    ];
                }
            }

            // 4. Help Desk Tickets
            if ($isDesk) {
                $openTickets = HelpDeskTicket::with('member.user:id,name')
                    ->where('org_id', $orgId)
                    ->whereIn('status', ['open', 'in_progress'])
                    ->latest('id')
                    ->limit(5)
                    ->get();

                foreach ($openTickets as $t) {
                    $who = $t->is_anonymous ? 'Anonymous' : ($t->member?->user?->name ?? 'Member');
                    $items[] = [
                        'id' => "ticket-open-{$t->id}-{$t->status}",
                        'ref' => $t->reference_code,
                        'category' => 'Help Desk',
                        'title' => "{$t->subject} ({$who})",
                        'subtitle' => 'Status: ' . ucwords(str_replace('_', ' ', $t->status)),
                        'href' => '/services',
                        'time' => $t->created_at?->diffForHumans() ?? 'Recently',
                        'isActionRequired' => true,
                    ];
                }
            } else {
                $myTickets = HelpDeskTicket::where('org_id', $orgId)
                    ->where('member_id', $member->id)
                    ->latest('updated_at')
                    ->limit(3)
                    ->get();

                foreach ($myTickets as $t) {
                    $items[] = [
                        'id' => "my-ticket-{$t->id}-{$t->status}",
                        'ref' => $t->reference_code,
                        'category' => 'Help Desk',
                        'title' => $t->subject,
                        'subtitle' => 'Status: ' . ucwords(str_replace('_', ' ', $t->status)),
                        'href' => '/services',
                        'time' => $t->updated_at?->diffForHumans() ?? 'Recently',
                        'isActionRequired' => false,
                    ];
                }
            }

            // 5. Recent Field Check-Ins for Leadership
            if ($isLeader) {
                $recentCheckins = FieldCheckin::with('member.user:id,name')
                    ->where('org_id', $orgId)
                    ->where('member_id', '!=', $member->id)
                    ->latest('checked_in_at')
                    ->limit(3)
                    ->get();

                foreach ($recentCheckins as $chk) {
                    $who = $chk->member?->user?->name ?? 'Team Member';
                    $items[] = [
                        'id' => "checkin-{$chk->id}",
                        'ref' => $chk->reference_code,
                        'category' => 'Check-In',
                        'title' => "{$who} checked in at {$chk->site_name}",
                        'subtitle' => $chk->location_label ?: ($chk->purpose ?: 'Field visit recorded'),
                        'href' => '/services',
                        'time' => $chk->checked_in_at?->diffForHumans() ?? 'Recently',
                        'isActionRequired' => false,
                    ];
                }
            }
            
            // 6. Unread / Unacknowledged Company Notices
            $unreadNotices = Notice::where('org_id', $orgId)
                ->whereDoesntHave('acknowledgments', fn ($q) => $q->where('member_id', $member->id))
                ->where(function ($q) use ($member) {
                    $q->whereNull('target_branch_id');
                    if ($member->branch_id) {
                        $q->orWhere('target_branch_id', $member->branch_id);
                    }
                })
                ->where(function ($q) use ($member) {
                    $q->whereNull('target_department_id');
                    if ($member->department_id) {
                        $q->orWhere('target_department_id', $member->department_id);
                    }
                })
                ->latest('published_at')
                ->limit(4)
                ->get();

            foreach ($unreadNotices as $ntc) {
                $items[] = [
                    'id' => "notice-unread-{$ntc->id}",
                    'ref' => $ntc->reference_code,
                    'category' => 'Notice',
                    'title' => $ntc->title,
                    'subtitle' => $ntc->priority === 'urgent' ? 'Urgent notice — tap to acknowledge' : 'New company notice',
                    'href' => '/notices',
                    'time' => $ntc->published_at?->diffForHumans() ?? 'Recently',
                    'isActionRequired' => $ntc->requires_acknowledgment,
                ];
            }


            return array_slice($items, 0, 15);
        } catch (\Throwable) {
            return [];
        }
    }
}