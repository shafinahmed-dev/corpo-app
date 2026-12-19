<?php

namespace App\Http\Controllers;

use App\Models\Branch;
use App\Models\Department;
use App\Models\OrgMember;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class WorkspaceSettingsController extends Controller
{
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

    private function canManageWorkspace(OrgMember $actor): bool
    {
        return $actor->hasBadge('ORG_OWNER') || $actor->hasBadge('HR_ADMIN');
    }

    public function index(Request $request): Response
    {
        $actor = $this->currentMember($request);
        $org = $actor->organization;
        $orgId = $actor->org_id;

        $counts = [
            'members' => OrgMember::where('org_id', $orgId)->where('is_active', true)->count(),
            'branches' => Branch::where('org_id', $orgId)->count(),
            'departments' => Department::where('org_id', $orgId)->count(),
        ];

        return Inertia::render('workspace/settings', [
            'workspace' => [
                'id' => $org->id,
                'name' => $org->name,
                'slug' => $org->slug,
                'tagline' => $org->tagline,
                'logo_url' => $org->logo_url,
                'address' => $org->address,
                'phone' => $org->phone,
                'email' => $org->email,
                'website' => $org->website,
                'registration_number' => $org->registration_number,
                'signatory_name' => $org->signatory_name,
                'signatory_title' => $org->signatory_title,
                'weekend_days' => $org->weekendDays(),
                'default_duty_start' => $org->default_duty_start ?? '09:00',
                'default_duty_end' => $org->default_duty_end ?? '18:00',
                'default_duty_hours' => (float) ($org->default_duty_hours ?? 9.0),
                'sandwich_leave_enabled' => (bool) ($org->sandwich_leave_enabled ?? false),
            ],
            'counts' => $counts,
            'canManage' => $this->canManageWorkspace($actor),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        abort_unless(
            $this->canManageWorkspace($actor),
            403,
            'Only Workspace Owners and HR Admins can update workspace settings.'
        );

        $org = $actor->organization;

        if ($request->filled('slug')) {
            $request->merge([
                'slug' => Str::slug((string) $request->input('slug')),
            ]);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => [
                'required',
                'string',
                'max:80',
                'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('organizations', 'slug')->ignore($org->id),
            ],
            'tagline' => ['nullable', 'string', 'max:160'],
            'address' => ['nullable', 'string', 'max:300'],
            'phone' => ['nullable', 'string', 'max:60'],
            'email' => ['nullable', 'email', 'max:160'],
            'website' => ['nullable', 'string', 'max:160'],
            'registration_number' => ['nullable', 'string', 'max:100'],
            'signatory_name' => ['nullable', 'string', 'max:120'],
            'signatory_title' => ['nullable', 'string', 'max:120'],
            'logo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,svg', 'max:3072'],
        ], [
            'slug.regex' => 'Workspace handle can only contain lowercase letters, numbers, and hyphens.',
        ]);

        $payload = [
            'name' => trim($validated['name']),
            'slug' => trim($validated['slug']),
            'tagline' => isset($validated['tagline']) && trim($validated['tagline']) !== '' ? trim($validated['tagline']) : null,
            'address' => isset($validated['address']) && trim($validated['address']) !== '' ? trim($validated['address']) : null,
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null,
            'email' => isset($validated['email']) && trim($validated['email']) !== '' ? trim($validated['email']) : null,
            'website' => isset($validated['website']) && trim($validated['website']) !== '' ? trim($validated['website']) : null,
            'registration_number' => isset($validated['registration_number']) && trim($validated['registration_number']) !== '' ? trim($validated['registration_number']) : null,
            'signatory_name' => isset($validated['signatory_name']) && trim($validated['signatory_name']) !== '' ? trim($validated['signatory_name']) : null,
            'signatory_title' => isset($validated['signatory_title']) && trim($validated['signatory_title']) !== '' ? trim($validated['signatory_title']) : null,
        ];

        if ($request->hasFile('logo')) {
            /** @var \Illuminate\Filesystem\FilesystemAdapter $disk */
            $disk = Storage::disk('public');

            if ($org->logo_path && $disk->exists($org->logo_path)) {
                $disk->delete($org->logo_path);
            }

            $payload['logo_path'] = $request->file('logo')->store("workspace-logos/org-{$org->id}", 'public');
        }

        $org->update($payload);

        return back();
    }

    public function destroyLogo(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        abort_unless($this->canManageWorkspace($actor), 403);

        $org = $actor->organization;

        if ($org->logo_path) {
            /** @var \Illuminate\Filesystem\FilesystemAdapter $disk */
            $disk = Storage::disk('public');
            if ($disk->exists($org->logo_path)) {
                $disk->delete($org->logo_path);
            }
            $org->update(['logo_path' => null]);
        }

        return back();
    }

    public function logo(Request $request): StreamedResponse
    {
        $actor = $this->currentMember($request);
        $org = $actor->organization;

        /** @var \Illuminate\Filesystem\FilesystemAdapter $disk */
        $disk = Storage::disk('public');

        abort_unless(
            $org && $org->logo_path && $disk->exists($org->logo_path),
            404,
            'Workspace logo not found.'
        );

        return $disk->response($org->logo_path);
    }

    }
