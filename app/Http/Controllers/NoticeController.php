<?php

namespace App\Http\Controllers;

use App\Models\Branch;
use App\Models\Department;
use App\Models\Notice;
use App\Models\NoticeAcknowledgment;
use App\Models\OrgMember;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class NoticeController extends Controller
{
    private function currentMember(Request $request): OrgMember
    {
        $user = $request->user();
        abort_unless($user && $user->active_org_id, 403, 'No active workspace selected.');

        $member = OrgMember::with(['organization', 'branch', 'department'])
            ->where('org_id', $user->active_org_id)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        abort_unless($member, 403, 'You are not an active member of this workspace.');

        return $member;
    }

    private function canPublish(OrgMember $actor): bool
    {
        return $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE')
            || $actor->hasBadge('OFFICE_ADMIN');
    }

    public function index(Request $request): Response
    {
        $actor = $this->currentMember($request);
        $orgId = $actor->org_id;
        $canPublish = $this->canPublish($actor);

        $branches = Branch::where('org_id', $orgId)->orderBy('name')->get(['id', 'name']);
        $departments = Department::where('org_id', $orgId)->orderBy('name')->get(['id', 'name']);

        $activeMembers = OrgMember::where('org_id', $orgId)
            ->where('is_active', true)
            ->get(['id', 'branch_id', 'department_id']);

        $query = Notice::with([
            'author.user:id,name',
            'targetBranch:id,name',
            'targetDepartment:id,name',
            'acknowledgments.member.user:id,name',
        ])
            ->where('org_id', $orgId)
            ->orderByDesc('is_pinned')
            ->orderByDesc('published_at')
            ->orderByDesc('id');

        if (! $canPublish) {
            $query->where(function ($q) use ($actor) {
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

        $notices = $query->limit(60)->get()->map(function (Notice $notice) use ($actor, $activeMembers, $canPublish) {
            $audienceCount = $activeMembers->filter(function (OrgMember $m) use ($notice) {
                if ($notice->target_branch_id && $m->branch_id !== $notice->target_branch_id) {
                    return false;
                }
                if ($notice->target_department_id && $m->department_id !== $notice->target_department_id) {
                    return false;
                }

                return true;
            })->count();

            $myAck = $notice->acknowledgments->firstWhere('member_id', $actor->id);

            return [
                'id' => $notice->id,
                'reference_code' => $notice->reference_code,
                'title' => $notice->title,
                'body' => $notice->body,
                'category' => $notice->category,
                'priority' => $notice->priority,
                'is_pinned' => $notice->is_pinned,
                'requires_acknowledgment' => $notice->requires_acknowledgment,
                'attachment_name' => $notice->attachment_name,
                'attachment_url' => $notice->attachment_url,
                'published_at' => $notice->published_at?->toIso8601String(),
                'author_name' => $notice->author?->user?->name ?? 'Management',
                'target_branch' => $notice->targetBranch?->name,
                'target_department' => $notice->targetDepartment?->name,
                'is_acknowledged' => $myAck !== null,
                'acknowledged_at' => $myAck?->acknowledged_at?->toIso8601String(),
                'ack_count' => $notice->acknowledgments->count(),
                'audience_count' => max(1, $audienceCount),
                'acknowledged_by' => $canPublish
                    ? $notice->acknowledgments
                        ->sortByDesc('acknowledged_at')
                        ->map(fn (NoticeAcknowledgment $ack) => [
                            'id' => $ack->id,
                            'name' => $ack->member?->user?->name ?? 'Member',
                            'acknowledged_at' => $ack->acknowledged_at?->toIso8601String(),
                        ])
                        ->values()
                        ->all()
                    : [],
            ];
        })->values();

        return Inertia::render('notices/index', [
            'notices' => $notices,
            'branches' => $branches,
            'departments' => $departments,
            'canPublish' => $canPublish,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        abort_unless($this->canPublish($actor), 403, 'You are not authorized to publish notices.');

        $orgId = $actor->org_id;

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'body' => ['required', 'string', 'max:5000'],
            'category' => [
                'required',
                Rule::in(['general', 'hr_policy', 'holiday_schedule', 'urgent_safety', 'event']),
            ],
            'priority' => ['required', Rule::in(['normal', 'urgent'])],
            'is_pinned' => ['sometimes', 'boolean'],
            'requires_acknowledgment' => ['sometimes', 'boolean'],
            'target_branch_id' => [
                'nullable',
                'integer',
                Rule::exists('branches', 'id')->where('org_id', $orgId),
            ],
            'target_department_id' => [
                'nullable',
                'integer',
                Rule::exists('departments', 'id')->where('org_id', $orgId),
            ],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp,doc,docx', 'max:5120'],
        ]);

        $attachmentPath = null;
        $attachmentName = null;
        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $attachmentPath = $file->store("notice-attachments/org-{$orgId}", 'public');
            $attachmentName = $file->getClientOriginalName();
        }

        $notice = Notice::create([
            'org_id' => $orgId,
            'author_member_id' => $actor->id,
            'title' => trim($validated['title']),
            'body' => trim($validated['body']),
            'category' => $validated['category'],
            'priority' => $validated['priority'],
            'is_pinned' => (bool) ($validated['is_pinned'] ?? false),
            'requires_acknowledgment' => (bool) ($validated['requires_acknowledgment'] ?? true),
            'target_branch_id' => $validated['target_branch_id'] ?? null,
            'target_department_id' => $validated['target_department_id'] ?? null,
            'attachment_path' => $attachmentPath,
            'attachment_name' => $attachmentName,
            'published_at' => now(),
        ]);

        NoticeAcknowledgment::firstOrCreate(
            ['notice_id' => $notice->id, 'member_id' => $actor->id],
            ['acknowledged_at' => now()]
        );

        return back();
    }

    public function acknowledge(Request $request, Notice $notice): RedirectResponse
    {
        $actor = $this->currentMember($request);
        abort_if($notice->org_id !== $actor->org_id, 404);

        NoticeAcknowledgment::firstOrCreate(
            ['notice_id' => $notice->id, 'member_id' => $actor->id],
            ['acknowledged_at' => now()]
        );

        return back();
    }

    public function togglePin(Request $request, Notice $notice): RedirectResponse
    {
        $actor = $this->currentMember($request);
        abort_if($notice->org_id !== $actor->org_id, 404);
        abort_unless($this->canPublish($actor), 403);

        $notice->update(['is_pinned' => ! $notice->is_pinned]);

        return back();
    }

    public function destroy(Request $request, Notice $notice): RedirectResponse
    {
        $actor = $this->currentMember($request);
        abort_if($notice->org_id !== $actor->org_id, 404);
        abort_unless($this->canPublish($actor), 403);

        if ($notice->attachment_path) {
            Storage::disk('public')->delete($notice->attachment_path);
        }

        $notice->delete();

        return back();
    }

    public function downloadAttachment(Request $request, Notice $notice): StreamedResponse
    {
        $actor = $this->currentMember($request);
        abort_if($notice->org_id !== $actor->org_id, 404);

        /** @var \Illuminate\Filesystem\FilesystemAdapter $disk */
        $disk = Storage::disk('public');
        abort_unless(
            $notice->attachment_path && $disk->exists($notice->attachment_path),
            404,
            'Attachment file not found.'
        );

        return $disk->response(
            $notice->attachment_path,
            $notice->attachment_name ?? basename($notice->attachment_path)
        );
    }
}
