<?php

namespace App\Http\Controllers;

use App\Models\Branch;
use App\Models\Department;
use App\Models\ExpenseClaim;
use App\Models\FieldCheckin;
use App\Models\HelpDeskTicket;
use App\Models\LeaveRequest;
use App\Models\Notice;
use App\Models\OfficialLetterRequest;
use App\Models\OrgMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GlobalSearchController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user || ! $user->active_org_id) {
            return $this->emptyResponse($request);
        }

        $orgId = (int) $user->active_org_id;
        $actor = OrgMember::where('org_id', $orgId)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        if (! $actor) {
            return $this->emptyResponse($request);
        }

        $q = trim((string) $request->query('q', ''));
        $scope = strtolower(trim((string) $request->query('scope', 'all')));

        if ($q === '') {
            return $this->emptyResponse($request, $scope);
        }

        $tokens = array_values(array_filter(
            preg_split('/\s+/', $q) ?: [],
            fn ($t) => mb_strlen($t) > 0
        ));

        // Parse computed reference codes like CHK-2026-0001, EXP-0002, TCK-1, NTC-2026-0003, LVE-1
        $refPrefix = null;
        $refId = null;
        if (preg_match('/^(CHK|EXP|TCK|LVE|NTC)[-\s]?(?:\d{4}[-\s]?)?0*(\d+)$/i', $q, $matches)) {
            $refPrefix = strtoupper($matches[1]);
            $refId = (int) $matches[2];
        }

        $isLeader = $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE');
        $isHrOrOwner = $actor->hasBadge('ORG_OWNER') || $actor->hasBadge('HR_ADMIN');
        $isFinance = $isLeader || $actor->hasBadge('ACCOUNTS');
        $isDesk = $isLeader
            || $actor->hasBadge('OFFICE_ADMIN')
            || $actor->hasBadge('TECH_HELPER')
            || $actor->hasBadge('IT_LEAD');
        $canPublishNotice = $isLeader || $actor->hasBadge('OFFICE_ADMIN');

        $directReportIds = OrgMember::where('org_id', $orgId)
            ->where('manager_id', $actor->id)
            ->pluck('id')
            ->all();

        $results = [];

        // 1. People & Org (Team Members, Branches, Departments)
        if ($scope === 'all' || $scope === 'people') {
            $members = OrgMember::with(['user:id,name,email', 'department:id,name', 'branch:id,name'])
                ->where('org_id', $orgId)
                ->where('is_active', true)
                ->where(function ($query) use ($tokens) {
                    foreach ($tokens as $token) {
                        $like = "%{$token}%";
                        $query->where(function ($sub) use ($like) {
                            $sub->where('job_title', 'like', $like)
                                ->orWhere('badges', 'like', $like)
                                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', $like)->orWhere('email', 'like', $like))
                                ->orWhereHas('department', fn ($d) => $d->where('name', 'like', $like))
                                ->orWhereHas('branch', fn ($b) => $b->where('name', 'like', $like));
                        });
                    }
                })
                ->limit(6)
                ->get();

            foreach ($members as $m) {
                $unit = collect([$m->job_title, $m->department?->name, $m->branch?->name])
                    ->filter()
                    ->implode(' • ');
                $results[] = [
                    'id' => "member-{$m->id}",
                    'type' => 'people',
                    'category' => 'Team Member',
                    'title' => $m->user?->name ?? 'Team Member',
                    'subtitle' => $unit ?: ($m->user?->email ?? ''),
                    'badge' => $m->user?->email ?? null,
                    'ref' => null,
                    'href' => "/people/{$m->id}",
                ];
            }

            $branches = Branch::where('org_id', $orgId)
                ->where(function ($query) use ($tokens) {
                    foreach ($tokens as $token) {
                        $like = "%{$token}%";
                        $query->where(fn ($sub) => $sub->where('name', 'like', $like)->orWhere('city', 'like', $like));
                    }
                })
                ->limit(3)
                ->get();

            foreach ($branches as $b) {
                $results[] = [
                    'id' => "branch-{$b->id}",
                    'type' => 'people',
                    'category' => 'Branch',
                    'title' => $b->name,
                    'subtitle' => $b->city ? "Office Branch • {$b->city}" : 'Office Branch',
                    'badge' => null,
                    'ref' => null,
                    'href' => '/people',
                    'score' => 80,
                ];
            }

            $departments = Department::where('org_id', $orgId)
                ->where(function ($query) use ($tokens) {
                    foreach ($tokens as $token) {
                        $query->where('name', 'like', "%{$token}%");
                    }
                })
                ->limit(3)
                ->get();

            foreach ($departments as $d) {
                $results[] = [
                    'id' => "dept-{$d->id}",
                    'type' => 'people',
                    'category' => 'Department',
                    'title' => $d->name,
                    'subtitle' => 'Workspace Department',
                    'badge' => null,
                    'ref' => null,
                    'href' => '/people',
                    'score' => 78,
                ];
            }
        }

        // 2. Notice Board
        if ($scope === 'all' || $scope === 'notices') {
            $noticesQuery = Notice::with('author.user:id,name')
                ->where('org_id', $orgId);

            if (! $canPublishNotice) {
                $noticesQuery->where(function ($qBuilder) use ($actor) {
                    $qBuilder->whereNull('target_branch_id');
                    if ($actor->branch_id) {
                        $qBuilder->orWhere('target_branch_id', $actor->branch_id);
                    }
                })->where(function ($qBuilder) use ($actor) {
                    $qBuilder->whereNull('target_department_id');
                    if ($actor->department_id) {
                        $qBuilder->orWhere('target_department_id', $actor->department_id);
                    }
                });
            }

            if ($refPrefix === 'NTC' && $refId) {
                $noticesQuery->where('id', $refId);
            } else {
                $noticesQuery->where(function ($query) use ($tokens) {
                    foreach ($tokens as $token) {
                        $like = "%{$token}%";
                        $query->where(function ($sub) use ($like) {
                            $sub->where('title', 'like', $like)
                                ->orWhere('body', 'like', $like)
                                ->orWhere('category', 'like', $like);
                        });
                    }
                });
            }

            foreach ($noticesQuery->latest('published_at')->limit(5)->get() as $ntc) {
                $results[] = [
                    'id' => "notice-{$ntc->id}",
                    'type' => 'notices',
                    'category' => 'Notice',
                    'title' => $ntc->title,
                    'subtitle' => str($ntc->body)->limit(80)->toString(),
                    'badge' => $ntc->priority === 'urgent' ? 'Urgent' : ($ntc->is_pinned ? 'Pinned' : null),
                    'ref' => $ntc->reference_code,
                    'href' => '/notices',
                    'score' => $refPrefix === 'NTC' ? 100 : 88,
                ];
            }
        }

        // 3. Field Check-Ins
        if ($scope === 'all' || $scope === 'checkins') {
            $checkinsQuery = FieldCheckin::with('member.user:id,name')
                ->where('org_id', $orgId);

            if (! $isLeader) {
                $checkinsQuery->whereIn('member_id', array_unique([$actor->id, ...$directReportIds]));
            }

            if ($refPrefix === 'CHK' && $refId) {
                $checkinsQuery->where('id', $refId);
            } else {
                $checkinsQuery->where(function ($query) use ($tokens) {
                    foreach ($tokens as $token) {
                        $like = "%{$token}%";
                        $query->where(function ($sub) use ($like) {
                            $sub->where('site_name', 'like', $like)
                                ->orWhere('purpose', 'like', $like)
                                ->orWhere('location_label', 'like', $like)
                                ->orWhereHas('member.user', fn ($u) => $u->where('name', 'like', $like));
                        });
                    }
                });
            }

            foreach ($checkinsQuery->latest('checked_in_at')->limit(5)->get() as $chk) {
                $who = $chk->member?->user?->name ?? 'Member';
                $sub = collect([$who, $chk->purpose, $chk->location_label])->filter()->implode(' • ');
                $results[] = [
                    'id' => "checkin-{$chk->id}",
                    'type' => 'checkins',
                    'category' => 'Field Check-In',
                    'title' => $chk->site_name,
                    'subtitle' => $sub,
                    'badge' => $chk->checked_in_at?->format('d/F/Y'),
                    'ref' => $chk->reference_code,
                    'href' => '/services?tab=checkins',
                    'score' => $refPrefix === 'CHK' ? 100 : 86,
                ];
            }
        }

        // 4. TA/DA Expense Claims
        if ($scope === 'all' || $scope === 'expenses') {
            $expensesQuery = ExpenseClaim::with('member.user:id,name')
                ->where('org_id', $orgId);

            if (! $isFinance) {
                $expensesQuery->whereIn('member_id', array_unique([$actor->id, ...$directReportIds]));
            }

            if ($refPrefix === 'EXP' && $refId) {
                $expensesQuery->where('id', $refId);
            } else {
                $expensesQuery->where(function ($query) use ($tokens) {
                    foreach ($tokens as $token) {
                        $like = "%{$token}%";
                        $query->where(function ($sub) use ($like) {
                            $sub->where('title', 'like', $like)
                                ->orWhere('status', 'like', $like)
                                ->orWhere('items', 'like', $like)
                                ->orWhereHas('member.user', fn ($u) => $u->where('name', 'like', $like));
                        });
                    }
                });
            }

            foreach ($expensesQuery->latest('id')->limit(5)->get() as $exp) {
                $who = $exp->member?->user?->name ?? 'Member';
                $amount = '৳' . number_format((float) $exp->total_amount, 0);
                $results[] = [
                    'id' => "expense-{$exp->id}",
                    'type' => 'expenses',
                    'category' => 'TA/DA Claim',
                    'title' => $exp->title,
                    'subtitle' => "{$who} • {$amount} • " . ($exp->claim_date?->format('d/F/Y') ?? ''),
                    'badge' => strtoupper($exp->status),
                    'ref' => $exp->reference_code,
                    'href' => '/services?tab=expenses',
                    'score' => $refPrefix === 'EXP' ? 100 : 85,
                ];
            }
        }

        // 5. Official Letters
        if ($scope === 'all' || $scope === 'letters') {
            $lettersQuery = OfficialLetterRequest::with('member.user:id,name')
                ->where('org_id', $orgId);

            if (! $isHrOrOwner) {
                $lettersQuery->where('member_id', $actor->id);
            }

            $lettersQuery->where(function ($query) use ($tokens) {
                foreach ($tokens as $token) {
                    $like = "%{$token}%";
                    $query->where(function ($sub) use ($like) {
                        $sub->where('reference_code', 'like', $like)
                            ->orWhere('letter_type', 'like', $like)
                            ->orWhere('purpose', 'like', $like)
                            ->orWhere('status', 'like', $like)
                            ->orWhereHas('member.user', fn ($u) => $u->where('name', 'like', $like));
                    });
                }
            });

            foreach ($lettersQuery->latest('id')->limit(5)->get() as $ltr) {
                $who = $ltr->member?->user?->name ?? 'Employee';
                $label = ucwords(str_replace('_', ' ', $ltr->letter_type));
                $results[] = [
                    'id' => "letter-{$ltr->id}",
                    'type' => 'letters',
                    'category' => 'Official Letter',
                    'title' => $label,
                    'subtitle' => collect([$who, strtoupper($ltr->language), $ltr->purpose])->filter()->implode(' • '),
                    'badge' => strtoupper($ltr->status),
                    'ref' => $ltr->reference_code,
                    'href' => '/services?tab=letters',
                    'score' => stripos($ltr->reference_code, $q) !== false ? 100 : 84,
                ];
            }
        }

        // 6. Help Desk & Speak Up Tickets
        if ($scope === 'all' || $scope === 'tickets') {
            $ticketsQuery = HelpDeskTicket::with('member.user:id,name')
                ->where('org_id', $orgId);

            if (! $isDesk) {
                $ticketsQuery->where('member_id', $actor->id);
            }

            if ($refPrefix === 'TCK' && $refId) {
                $ticketsQuery->where('id', $refId);
            } else {
                $ticketsQuery->where(function ($query) use ($tokens) {
                    foreach ($tokens as $token) {
                        $like = "%{$token}%";
                        $query->where(function ($sub) use ($like) {
                            $sub->where('subject', 'like', $like)
                                ->orWhere('description', 'like', $like)
                                ->orWhere('category', 'like', $like)
                                ->orWhere('status', 'like', $like);
                        });
                    }
                });
            }

            foreach ($ticketsQuery->latest('id')->limit(5)->get() as $t) {
                $who = $t->is_anonymous ? 'Anonymous' : ($t->member?->user?->name ?? 'Member');
                $results[] = [
                    'id' => "ticket-{$t->id}",
                    'type' => 'tickets',
                    'category' => 'Help Desk',
                    'title' => $t->subject,
                    'subtitle' => "{$who} • " . str($t->description)->limit(70)->toString(),
                    'badge' => 'Status: ' . ucwords(str_replace('_', ' ', $t->status)),
                    'ref' => $t->reference_code,
                    'href' => '/services?tab=tickets',
                    'score' => $refPrefix === 'TCK' ? 100 : 84,
                ];
            }
        }

        // 7. Leave Requests
        if ($scope === 'all' || $scope === 'leave') {
            $leaveQuery = LeaveRequest::with(['member.user:id,name', 'leaveType:id,name'])
                ->where('org_id', $orgId);

            if (! $isLeader) {
                $leaveQuery->whereIn('member_id', array_unique([$actor->id, ...$directReportIds]));
            }

            if ($refPrefix === 'LVE' && $refId) {
                $leaveQuery->where('id', $refId);
            } else {
                $leaveQuery->where(function ($query) use ($tokens) {
                    foreach ($tokens as $token) {
                        $like = "%{$token}%";
                        $query->where(function ($sub) use ($like) {
                            $sub->where('reason', 'like', $like)
                                ->orWhere('status', 'like', $like)
                                ->orWhereHas('leaveType', fn ($lt) => $lt->where('name', 'like', $like)->orWhere('code', 'like', $like))
                                ->orWhereHas('member.user', fn ($u) => $u->where('name', 'like', $like));
                        });
                    }
                });
            }

            foreach ($leaveQuery->latest('id')->limit(5)->get() as $lr) {
                $who = $lr->member?->user?->name ?? 'Member';
                $type = $lr->leaveType?->name ?? 'Leave';
                $dates = ($lr->start_date?->format('d/F/Y') ?? '') . ' – ' . ($lr->end_date?->format('d/F/Y') ?? '');
                $results[] = [
                    'id' => "leave-{$lr->id}",
                    'type' => 'leave',
                    'category' => 'Leave Request',
                    'title' => "{$type} ({$lr->days_count}d) — {$who}",
                    'subtitle' => collect([$dates, $lr->reason])->filter()->implode(' • '),
                    'badge' => strtoupper($lr->status),
                    'ref' => $lr->reference_code,
                    'href' => $lr->status === 'pending' && $lr->member_id !== $actor->id
                        ? '/leave?tab=approvals'
                        : '/leave?tab=balances',
                    'score' => $refPrefix === 'LVE' ? 100 : 83,
                ];
            }
        }

        usort($results, fn (array $a, array $b) => ($b['score'] ?? 0) <=> ($a['score'] ?? 0));

        return response()->json([
            'query' => $q,
            'scope' => $scope,
            'engine' => 'instant_keyword',
            'ai_ready' => true,
            'ai_summary' => null,
            'total' => count($results),
            'results' => array_slice($results, 0, 25),
        ]);
    }

    private function emptyResponse(Request $request, string $scope = 'all'): JsonResponse
    {
        return response()->json([
            'query' => (string) $request->query('q', ''),
            'scope' => $scope,
            'engine' => 'instant_keyword',
            'ai_ready' => true,
            'ai_summary' => null,
            'total' => 0,
            'results' => [],
        ]);
    }
}