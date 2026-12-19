<?php

namespace App\Http\Controllers;

use App\Models\ChatMessage;
use App\Models\ChatRead;
use App\Models\OrgMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkspaceChatController extends Controller
{
    private function currentMember(Request $request): OrgMember
    {
        $user = $request->user();
        abort_unless($user && $user->active_org_id, 403, 'No active workspace selected.');

        $member = OrgMember::with(['user:id,name', 'department:id,name'])
            ->where('org_id', $user->active_org_id)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        abort_unless($member, 403, 'You are not an active member of this workspace.');

        return $member;
    }

    private function hasSpecialHat(OrgMember $actor): bool
    {
        $badges = is_array($actor->badges) ? $actor->badges : [];
        $special = array_filter(
            $badges,
            fn ($b) => is_string($b)
                && trim($b) !== ''
                && ! in_array(strtoupper(trim($b)), ['MEMBER', 'EMPLOYEE'], true)
        );

        return count($special) > 0;
    }

    /**
     * Strict territorial channel list for the current member.
     *
     * @return array<string, array<string, mixed>>
     */
    private function allowedChannels(OrgMember $actor): array
    {
        $orgId = $actor->org_id;
        $channels = [];

        // 1. General — everyone in the active workspace
        $channels['general'] = [
            'key' => 'general',
            'kind' => 'general',
            'name' => 'General',
            'description' => 'Everyone in the workspace',
            'member_count' => OrgMember::where('org_id', $orgId)
                ->where('is_active', true)
                ->count(),
        ];

        // 2. Assigned Department — strictly employees assigned to this department only
        if ($actor->department_id && $actor->department) {
            $deptKey = "dept:{$actor->department_id}";
            $channels[$deptKey] = [
                'key' => $deptKey,
                'kind' => 'department',
                'name' => $actor->department->name,
                'description' => 'Department members only — private territory',
                'member_count' => OrgMember::where('org_id', $orgId)
                    ->where('is_active', true)
                    ->where('department_id', $actor->department_id)
                    ->count(),
            ];
        }

        // 3. Management — Owners, HR Admins, Executives & Special Hat holders only
        if ($this->hasSpecialHat($actor)) {
            $mgmtCount = OrgMember::where('org_id', $orgId)
                ->where('is_active', true)
                ->get(['id', 'badges'])
                ->filter(fn (OrgMember $m) => $this->hasSpecialHat($m))
                ->count();

            $channels['management'] = [
                'key' => 'management',
                'kind' => 'management',
                'name' => 'Management',
                'description' => 'Owners, HR Admins & Special Hat holders only',
                'member_count' => $mgmtCount,
            ];
        }

        return $channels;
    }

    private function formatMessage(ChatMessage $msg, int $actorMemberId): array
    {
        return [
            'id' => $msg->id,
            'channel_key' => $msg->channel_key,
            'member_id' => $msg->member_id,
            'is_mine' => $msg->member_id === $actorMemberId,
            'sender_name' => $msg->member?->user?->name ?? 'Team Member',
            'sender_title' => $msg->member?->job_title ?? '',
            'body' => $msg->body,
            'created_at' => $msg->created_at?->toIso8601String(),
            'time_label' => $msg->created_at?->format('h:i A') ?? '',
            'date_label' => $msg->created_at?->format('d M Y') ?? '',
        ];
    }

    private function markChannelReadUpTo(OrgMember $actor, string $channelKey, int $messageId): void
    {
        if ($messageId <= 0) {
            return;
        }

        $record = ChatRead::firstOrNew([
            'member_id' => $actor->id,
            'channel_key' => $channelKey,
        ]);

        $record->org_id = $actor->org_id;
        if ($messageId > (int) $record->last_read_message_id) {
            $record->last_read_message_id = $messageId;
            $record->save();
        }
    }

    public function channels(Request $request): JsonResponse
    {
        $actor = $this->currentMember($request);
        $allowed = $this->allowedChannels($actor);
        $keys = array_keys($allowed);

        $readMap = ChatRead::where('member_id', $actor->id)
            ->whereIn('channel_key', $keys)
            ->pluck('last_read_message_id', 'channel_key');

        $list = [];
        $totalUnread = 0;

        foreach ($allowed as $key => $meta) {
            $lastReadId = (int) ($readMap[$key] ?? 0);

            $unreadCount = ChatMessage::where('org_id', $actor->org_id)
                ->where('channel_key', $key)
                ->where('id', '>', $lastReadId)
                ->where('member_id', '!=', $actor->id)
                ->count();

            $latest = ChatMessage::with('member.user:id,name')
                ->where('org_id', $actor->org_id)
                ->where('channel_key', $key)
                ->latest('id')
                ->first();

            $totalUnread += $unreadCount;

            $list[] = [
                ...$meta,
                'unread_count' => $unreadCount,
                'latest_preview' => $latest
                    ? ($latest->member?->user?->name ?? 'Member') . ': ' . str($latest->body)->limit(48)->toString()
                    : 'No messages yet',
                'latest_at' => $latest?->created_at?->format('h:i A'),
            ];
        }

        return response()->json([
            'total_unread' => $totalUnread,
            'channels' => $list,
        ]);
    }

    public function messages(Request $request): JsonResponse
    {
        $actor = $this->currentMember($request);
        $allowed = $this->allowedChannels($actor);

        $channelKey = trim((string) $request->query('channel', 'general'));
        abort_unless(
            array_key_exists($channelKey, $allowed),
            403,
            'You do not have access to this conversation.'
        );

        $afterId = max(0, (int) $request->query('after_id', 0));

        $query = ChatMessage::with('member.user:id,name')
            ->where('org_id', $actor->org_id)
            ->where('channel_key', $channelKey);

        if ($afterId > 0) {
            $rows = $query->where('id', '>', $afterId)
                ->orderBy('id')
                ->limit(50)
                ->get();
        } else {
            $rows = $query->orderByDesc('id')
                ->limit(60)
                ->get()
                ->reverse()
                ->values();
        }

        $maxId = (int) ($rows->last()?->id ?? 0);
        if ($maxId > 0) {
            $this->markChannelReadUpTo($actor, $channelKey, $maxId);
        }

        return response()->json([
            'channel' => $allowed[$channelKey],
            'messages' => $rows
                ->map(fn (ChatMessage $m) => $this->formatMessage($m, $actor->id))
                ->values()
                ->all(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $actor = $this->currentMember($request);
        $allowed = $this->allowedChannels($actor);

        $validated = $request->validate([
            'channel_key' => ['required', 'string', 'max:64'],
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $channelKey = trim($validated['channel_key']);
        abort_unless(
            array_key_exists($channelKey, $allowed),
            403,
            'You cannot post outside your assigned conversation territory.'
        );

        $body = trim($validated['body']);
        abort_if($body === '', 422, 'Message cannot be empty.');

        $message = ChatMessage::create([
            'org_id' => $actor->org_id,
            'channel_key' => $channelKey,
            'member_id' => $actor->id,
            'body' => $body,
        ]);

        $message->load('member.user:id,name');

        // Mark sender as caught up so they don't get an unread badge for their own message
        $this->markChannelReadUpTo($actor, $channelKey, $message->id);

        return response()->json([
            'message' => $this->formatMessage($message, $actor->id),
        ], 201);
    }

    public function markRead(Request $request): JsonResponse
    {
        $actor = $this->currentMember($request);
        $allowed = $this->allowedChannels($actor);

        $validated = $request->validate([
            'channel_key' => ['required', 'string', 'max:64'],
        ]);

        $channelKey = trim($validated['channel_key']);
        abort_unless(array_key_exists($channelKey, $allowed), 403);

        $latestId = (int) ChatMessage::where('org_id', $actor->org_id)
            ->where('channel_key', $channelKey)
            ->max('id');

        if ($latestId > 0) {
            $this->markChannelReadUpTo($actor, $channelKey, $latestId);
        }

        return response()->json(['ok' => true]);
    }
}