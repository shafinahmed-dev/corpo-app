<?php

namespace App\Http\Controllers;

use App\Models\Branch;
use App\Models\Department;
use App\Models\OrgMember;
use App\Models\Organization;
use App\Models\User;
use App\Services\MemberProfileBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;


class PeopleController extends Controller
{
    private const ALLOWED_BADGES = [
        'ORG_OWNER',
        'EXECUTIVE',
        'HR_ADMIN',
        'ACCOUNTS',
        'OFFICE_ADMIN',
        'TECH_HELPER',
        'IT_LEAD',
    ];

    private function currentMember(Request $request): OrgMember
    {
        $user = $request->user();
        abort_unless($user, 403, 'Authentication required.');

        if (! $user->active_org_id) {
            $existing = OrgMember::where('user_id', $user->id)
                ->where('is_active', true)
                ->first();

            if ($existing) {
                $user->forceFill(['active_org_id' => $existing->org_id])->save();
            } else {
                $orgName = $user->name . "'s Workspace";
                $baseSlug = Str::slug($orgName) ?: 'workspace';
                $slug = $baseSlug;
                $suffix = 1;
                while (Organization::where('slug', $slug)->exists()) {
                    $slug = $baseSlug . '-' . $suffix;
                    $suffix++;
                }

                $org = Organization::create([
                    'name' => $orgName,
                    'slug' => $slug,
                ]);

                $existing = OrgMember::create([
                    'org_id' => $org->id,
                    'user_id' => $user->id,
                    'job_title' => 'Workspace Owner',
                    'badges' => ['ORG_OWNER', 'HR_ADMIN'],
                    'is_active' => true,
                ]);

                $user->forceFill(['active_org_id' => $org->id])->save();
            }
        }

        $member = OrgMember::where('org_id', $user->active_org_id)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        abort_unless($member, 403, 'You are not an active member of this workspace.');

        return $member;
    }


    private function authorizeAdmin(OrgMember $actor): void
    {
        abort_unless(
            $actor->hasBadge('ORG_OWNER') || $actor->hasBadge('HR_ADMIN'),
            403,
            'Only Workspace Owners and HR Admins can manage people and organization structure.'
        );
    }

    public function index(Request $request): Response
    {
        $actor = $this->currentMember($request);
        $orgId = $actor->org_id;

        $members = OrgMember::with([
            'user:id,name,email',
            'branch:id,name,city',
            'department:id,name',
            'manager.user:id,name',
        ])
            ->where('org_id', $orgId)
            ->orderBy('id')
            ->get();

        $branches = Branch::where('org_id', $orgId)
            ->orderBy('name')
            ->get();

        $departments = Department::where('org_id', $orgId)
            ->orderBy('name')
            ->get();

        return Inertia::render('people/index', [
            'members' => $members,
            'branches' => $branches,
            'departments' => $departments,
            'canManage' => $actor->hasBadge('ORG_OWNER') || $actor->hasBadge('HR_ADMIN'),
        ]);
    }
    public function storeBranch(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizeAdmin($actor);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'city' => ['nullable', 'string', 'max:120'],
            'address' => ['nullable', 'string', 'max:255'],
        ]);

        Branch::create([
            'org_id' => $actor->org_id,
            'name' => trim($validated['name']),
            'city' => isset($validated['city']) ? trim($validated['city']) : null,
            'address' => isset($validated['address']) ? trim($validated['address']) : null,
        ]);

        return back();
    }

    public function storeDepartment(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizeAdmin($actor);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
        ]);

        Department::create([
            'org_id' => $actor->org_id,
            'name' => trim($validated['name']),
        ]);

        return back();
    }

    public function storeMember(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizeAdmin($actor);
        $orgId = $actor->org_id;

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'password' => ['nullable', 'string', 'min:8'],
            'job_title' => ['required', 'string', 'max:120'],
            'joined_at' => ['nullable', 'date'],
            'branch_id' => [
                'nullable',
                'integer',
                Rule::exists('branches', 'id')->where('org_id', $orgId),
            ],
            'department_id' => [
                'nullable',
                'integer',
                Rule::exists('departments', 'id')->where('org_id', $orgId),
            ],
            'manager_id' => [
                'nullable',
                'integer',
                Rule::exists('org_members', 'id')->where('org_id', $orgId),
            ],
            'badges' => ['nullable', 'array'],
            'badges.*' => ['string', Rule::in(self::ALLOWED_BADGES)],
        ]);

        DB::transaction(function () use ($validated, $orgId): void {
            $email = strtolower(trim($validated['email']));
            $user = User::where('email', $email)->first();

            if (! $user) {
                if (empty($validated['password'])) {
                    throw ValidationException::withMessages([
                        'password' => 'A temporary password (minimum 8 characters) is required for a new user account.',
                    ]);
                }

                $user = User::create([
                    'name' => trim($validated['name']),
                    'email' => $email,
                    'password' => $validated['password'],
                    'active_org_id' => $orgId,
                ]);
            } elseif (! $user->active_org_id) {
                $user->update(['active_org_id' => $orgId]);
            }

            $alreadyMember = OrgMember::where('org_id', $orgId)
                ->where('user_id', $user->id)
                ->exists();

            if ($alreadyMember) {
                throw ValidationException::withMessages([
                    'email' => 'This person is already a member of your organization.',
                ]);
            }

            OrgMember::create([
                'org_id' => $orgId,
                'user_id' => $user->id,
                'branch_id' => $validated['branch_id'] ?? null,
                'department_id' => $validated['department_id'] ?? null,
                'manager_id' => $validated['manager_id'] ?? null,
                'job_title' => trim($validated['job_title']),
                'joined_at' => $validated['joined_at'] ?? null,
                'badges' => array_values(array_unique($validated['badges'] ?? [])),
                'is_active' => true,
            ]);
        });

        return back();
    }

    public function updateMember(Request $request, OrgMember $member): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $this->authorizeAdmin($actor);

        abort_if($member->org_id !== $actor->org_id, 404);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'job_title' => ['sometimes', 'string', 'max:120'],
            'joined_at' => ['sometimes', 'nullable', 'date'],
            'manager_id' => [
                'sometimes',
                'nullable',
                'integer',
                Rule::exists('org_members', 'id')->where('org_id', $actor->org_id),
            ],
        ]);

        if (array_key_exists('manager_id', $validated) && (int) $validated['manager_id'] === $member->id) {
            throw ValidationException::withMessages([
                'manager_id' => 'A member cannot be assigned as their own direct manager.',
            ]);
        }

        if (isset($validated['name'])) {
            $member->user?->update(['name' => trim($validated['name'])]);
            unset($validated['name']);
        }

        if (array_key_exists('badges', $validated)) {
            $validated['badges'] = array_values(array_unique($validated['badges']));
        }

        $member->update($validated);

        return back();
    }

    public function show(Request $request, OrgMember $member, MemberProfileBuilder $builder): Response
    {
        $user = $request->user();
        abort_unless($user && $user->active_org_id, 403, 'No active workspace selected.');

        $orgId = (int) $user->active_org_id;
        abort_unless((int) $member->org_id === $orgId, 404);

        $viewer = OrgMember::where('org_id', $orgId)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        abort_unless($viewer, 403, 'You are not an active member of this workspace.');

        return Inertia::render('people/show', [
            'companyName' => $user->activeOrganization?->name ?? 'Corpo Workspace',
            'profile' => $builder->build($viewer, $member),
        ]);
    }

    public function preview(Request $request, OrgMember $member, MemberProfileBuilder $builder): JsonResponse
    {
        $user = $request->user();
        abort_unless($user && $user->active_org_id, 403, 'No active workspace selected.');

        $orgId = (int) $user->active_org_id;
        abort_unless((int) $member->org_id === $orgId, 404);

        $viewer = OrgMember::where('org_id', $orgId)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        abort_unless($viewer, 403, 'You are not an active member of this workspace.');

        return response()->json($builder->build($viewer, $member));
    }

}
