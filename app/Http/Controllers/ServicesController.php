<?php

namespace App\Http\Controllers;

use App\Models\ExpenseClaim;
use App\Models\FieldCheckin;
use App\Models\HelpDeskTicket;
use App\Models\OfficialLetterRequest;
use App\Models\OrgMember;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ServicesController extends Controller
{
    private function currentMember(Request $request): OrgMember
    {
        $user = $request->user();
        abort_unless($user && $user->active_org_id, 403, 'No active workspace selected.');

        $member = OrgMember::with(['organization', 'user', 'department', 'branch'])
            ->where('org_id', $user->active_org_id)
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        abort_unless($member, 403, 'You are not an active member of this workspace.');

        return $member;
    }

    private function canReviewExpenses(OrgMember $actor): bool
    {
        return $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE')
            || $actor->hasBadge('ACCOUNTS')
            || OrgMember::where('org_id', $actor->org_id)
                ->where('manager_id', $actor->id)
                ->exists();
    }

    private function canIssueLetters(OrgMember $actor): bool
    {
        return $actor->hasBadge('ORG_OWNER') || $actor->hasBadge('HR_ADMIN');
    }

    private function canManageDesk(OrgMember $actor): bool
    {
        return $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('OFFICE_ADMIN')
            || $actor->hasBadge('TECH_HELPER')
            || $actor->hasBadge('IT_LEAD');
    }

    public function storeLetter(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);

        $validated = $request->validate([
            'letter_type' => [
                'required',
                Rule::in([
                    'employment_certificate',
                    'noc_visa',
                    'salary_certificate',
                    'experience_letter',
                ]),
            ],
            'language' => ['required', Rule::in(['en', 'bn'])],
            'purpose' => ['nullable', 'string', 'max:255'],
        ]);

        $refCode = 'CRP-' . now()->format('Y') . '-' . strtoupper(Str::random(5));

        OfficialLetterRequest::create([
            'org_id' => $actor->org_id,
            'member_id' => $actor->id,
            'letter_type' => $validated['letter_type'],
            'language' => $validated['language'],
            'purpose' => isset($validated['purpose']) ? trim($validated['purpose']) : null,
            'reference_code' => $refCode,
            'status' => 'pending',
        ]);

        return back();
    }

    public function decideLetter(Request $request, OfficialLetterRequest $letter): RedirectResponse
    {
        $actor = $this->currentMember($request);
        abort_if($letter->org_id !== $actor->org_id, 404);
        abort_unless($this->canIssueLetters($actor), 403, 'Only Owners and HR Admins can issue letters.');

        $validated = $request->validate([
            'status' => ['required', Rule::in(['issued', 'rejected'])],
            'custom_body' => ['nullable', 'string', 'max:2000'],
        ]);

        $letter->update([
            'status' => $validated['status'],
            'issued_by_member_id' => $actor->id,
            'issued_at' => now(),
            'custom_body' => isset($validated['custom_body']) ? trim($validated['custom_body']) : null,
        ]);

        return back();
    }

    public function storeTicket(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);

        $validated = $request->validate([
            'category' => ['required', Rule::in(['it_support', 'office_admin', 'hr_query', 'speak_up'])],
            'subject' => ['required', 'string', 'max:160'],
            'description' => ['required', 'string', 'max:2000'],
            'priority' => ['required', Rule::in(['normal', 'urgent'])],
            'is_anonymous' => ['sometimes', 'boolean'],
        ]);

        $isAnonymous = (bool) ($validated['is_anonymous'] ?? false) || $validated['category'] === 'speak_up';

        HelpDeskTicket::create([
            'org_id' => $actor->org_id,
            'member_id' => $isAnonymous ? null : $actor->id,
            'category' => $validated['category'],
            'subject' => trim($validated['subject']),
            'description' => trim($validated['description']),
            'priority' => $validated['priority'],
            'is_anonymous' => $isAnonymous,
            'status' => 'open',
        ]);

        return back();
    }

    public function updateTicketStatus(Request $request, HelpDeskTicket $ticket): RedirectResponse
    {
        $actor = $this->currentMember($request);
        abort_if($ticket->org_id !== $actor->org_id, 404);
        abort_unless($this->canManageDesk($actor), 403, 'Not authorized to manage help desk tickets.');

        $validated = $request->validate([
            'status' => ['required', Rule::in(['open', 'in_progress', 'resolved'])],
            'resolution_note' => ['nullable', 'string', 'max:500'],
        ]);

        $payload = [
            'status' => $validated['status'],
            'resolution_note' => isset($validated['resolution_note']) && trim($validated['resolution_note']) !== ''
                ? trim($validated['resolution_note'])
                : $ticket->resolution_note,
            'resolved_at' => $validated['status'] === 'resolved' ? now() : null,
        ];

        if (Schema::hasColumn('help_desk_tickets', 'resolved_by_member_id')) {
            $payload['resolved_by_member_id'] = $actor->id;
        } elseif (Schema::hasColumn('help_desk_tickets', 'assigned_to_member_id')) {
            $payload['assigned_to_member_id'] = $actor->id;
        }

        $ticket->update($payload);

        return back();
    }

    public function storeExpense(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'claim_date' => ['required', 'date'],
            'items' => ['required', 'array', 'min:1', 'max:20'],
            'items.*.category' => ['required', 'string', 'max:50'],
            'items.*.description' => ['required', 'string', 'max:160'],
            'items.*.amount' => ['required', 'numeric', 'min:1', 'max:1000000'],
            'receipt' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $cleanItems = [];
        $totalAmount = 0.0;
        foreach ($validated['items'] as $row) {
            $amt = round((float) $row['amount'], 2);
            $totalAmount += $amt;
            $cleanItems[] = [
                'category' => trim($row['category']),
                'description' => trim($row['description']),
                'amount' => $amt,
            ];
        }

        $receiptPath = null;
        $receiptName = null;
        if ($request->hasFile('receipt')) {
            $file = $request->file('receipt');
            $receiptPath = $file->store("expense-receipts/org-{$actor->org_id}", 'public');
            $receiptName = $file->getClientOriginalName();
        }

        ExpenseClaim::create([
            'org_id' => $actor->org_id,
            'member_id' => $actor->id,
            'title' => trim($validated['title']),
            'claim_date' => $validated['claim_date'],
            'items' => $cleanItems,
            'total_amount' => round($totalAmount, 2),
            'receipt_path' => $receiptPath,
            'receipt_name' => $receiptName,
            'status' => 'pending',
        ]);

        return back();
    }

    public function decideExpense(Request $request, ExpenseClaim $expense): RedirectResponse
    {
        $actor = $this->currentMember($request);
        $expense->loadMissing('member');
        abort_if($expense->org_id !== $actor->org_id, 404);

        $isGlobal = $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE')
            || $actor->hasBadge('ACCOUNTS');
        $isDirectManager = $expense->member?->manager_id === $actor->id;

        abort_unless($isGlobal || $isDirectManager, 403, 'Not authorized to review expense claims.');

        $validated = $request->validate([
            'status' => ['required', Rule::in(['approved', 'rejected', 'paid'])],
            'reviewer_note' => ['nullable', 'string', 'max:300'],
        ]);

        $expense->update([
            'status' => $validated['status'],
            'reviewed_by_member_id' => $actor->id,
            'reviewed_at' => now(),
            'reviewer_note' => isset($validated['reviewer_note']) ? trim($validated['reviewer_note']) : null,
        ]);

        return back();
    }

    public function downloadExpenseReceipt(Request $request, ExpenseClaim $expense): StreamedResponse
    {
        $actor = $this->currentMember($request);
        abort_if($expense->org_id !== $actor->org_id, 404);

        /** @var \Illuminate\Filesystem\FilesystemAdapter $disk */
        $disk = Storage::disk('public');
        abort_unless(
            $expense->receipt_path && $disk->exists($expense->receipt_path),
            404,
            'Receipt file not found.'
        );

        return $disk->response($expense->receipt_path, $expense->receipt_name ?? basename($expense->receipt_path));
    }

    public function storeCheckin(Request $request): RedirectResponse
    {
        $actor = $this->currentMember($request);

        $validated = $request->validate([
            'site_name' => ['required', 'string', 'max:160'],
            'purpose' => ['nullable', 'string', 'max:255'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'accuracy_meters' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'location_label' => ['nullable', 'string', 'max:255'],
            'consent_given' => ['accepted'],
            'photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'consent_given.accepted' => 'Explicit location consent is required before recording a field check-in.',
        ]);

        $photoPath = null;
        $photoName = null;
        if ($request->hasFile('photo')) {
            $file = $request->file('photo');
            $photoPath = $file->store("field-checkins/org-{$actor->org_id}", 'public');
            $photoName = $file->getClientOriginalName();
        }

        FieldCheckin::create([
            'org_id' => $actor->org_id,
            'member_id' => $actor->id,
            'site_name' => trim($validated['site_name']),
            'purpose' => isset($validated['purpose']) ? trim($validated['purpose']) : null,
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null,
            'accuracy_meters' => $validated['accuracy_meters'] ?? null,
            'location_label' => isset($validated['location_label']) ? trim($validated['location_label']) : null,
            'consent_given' => true,
            'photo_path' => $photoPath,
            'photo_name' => $photoName,
            'checked_in_at' => now(),
        ]);

        return back();
    }

    public function downloadCheckinPhoto(Request $request, FieldCheckin $checkin): StreamedResponse
    {
        $actor = $this->currentMember($request);
        abort_if($checkin->org_id !== $actor->org_id, 404);

        /** @var \Illuminate\Filesystem\FilesystemAdapter $disk */
        $disk = Storage::disk('public');
        abort_unless(
            $checkin->photo_path && $disk->exists($checkin->photo_path),
            404,
            'Check-in photo not found.'
        );

        return $disk->response($checkin->photo_path, $checkin->photo_name ?? basename($checkin->photo_path));
    }

    public function index(Request $request): Response
    {
        $actor = $this->currentMember($request);
        $orgId = $actor->org_id;

        $canReviewExpenses = $this->canReviewExpenses($actor);
        $canIssueLetters = $this->canIssueLetters($actor);
        $canManageDesk = $this->canManageDesk($actor);

        $isAdminOrExec = $actor->hasBadge('ORG_OWNER')
            || $actor->hasBadge('HR_ADMIN')
            || $actor->hasBadge('EXECUTIVE');

        $latestMyCheckin = FieldCheckin::where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->latest('checked_in_at')
            ->first(['id', 'site_name', 'purpose', 'location_label', 'checked_in_at']);

        $checkinsQuery = FieldCheckin::with([
            'member.user:id,name',
            'member.department:id,name',
        ])
            ->where('org_id', $orgId)
            ->latest('checked_in_at')
            ->limit(40);

        if (! $isAdminOrExec) {
            $directIds = OrgMember::where('org_id', $orgId)
                ->where('manager_id', $actor->id)
                ->pluck('id')
                ->all();
            $checkinsQuery->whereIn('member_id', [$actor->id, ...$directIds]);
        }

        $checkins = $checkinsQuery->get();

        $myExpenses = ExpenseClaim::with('reviewer.user:id,name')
            ->where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->latest('id')
            ->limit(30)
            ->get();

        $teamExpenses = [];
        if ($canReviewExpenses) {
            $isGlobalFinance = $isAdminOrExec || $actor->hasBadge('ACCOUNTS');
            $teamQuery = ExpenseClaim::with([
                'member.user:id,name',
                'member.department:id,name',
                'reviewer.user:id,name',
            ])
                ->where('org_id', $orgId)
                ->latest('id')
                ->limit(40);

            if (! $isGlobalFinance) {
                $directIds = OrgMember::where('org_id', $orgId)
                    ->where('manager_id', $actor->id)
                    ->pluck('id')
                    ->all();
                $teamQuery->whereIn('member_id', count($directIds) > 0 ? $directIds : [-1]);
            }

            $teamExpenses = $teamQuery->get();
        }

        $myLetters = OfficialLetterRequest::with([
            'member.user:id,name',
            'member.department:id,name',
            'issuer.user:id,name',
        ])
            ->where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->latest('id')
            ->limit(25)
            ->get();

        $teamLetters = $canIssueLetters
            ? OfficialLetterRequest::with([
                'member.user:id,name',
                'member.department:id,name',
                'issuer.user:id,name',
            ])
                ->where('org_id', $orgId)
                ->latest('id')
                ->limit(40)
                ->get()
            : [];

        $myTickets = HelpDeskTicket::where('org_id', $orgId)
            ->where('member_id', $actor->id)
            ->latest('id')
            ->limit(25)
            ->get();

        $teamTickets = $canManageDesk
            ? HelpDeskTicket::with([
                'member.user:id,name',
                'member.department:id,name',
            ])
                ->where('org_id', $orgId)
                ->latest('id')
                ->limit(40)
                ->get()
                ->map(function (HelpDeskTicket $ticket) {
                    if ($ticket->is_anonymous) {
                        $ticket->setRelation('member', null);
                    }

                    return $ticket;
                })
                ->values()
            : [];

        return Inertia::render('services/index', [
            'latestMyCheckin' => $latestMyCheckin,
            'checkins' => $checkins,
            'myExpenses' => $myExpenses,
            'teamExpenses' => $teamExpenses,
            'myLetters' => $myLetters,
            'teamLetters' => $teamLetters,
            'myTickets' => $myTickets,
            'teamTickets' => $teamTickets,
            'canReviewExpenses' => $canReviewExpenses,
            'canIssueLetters' => $canIssueLetters,
            'canManageDesk' => $canManageDesk,
            'orgInfo' => [
                'name' => $actor->organization?->name ?? 'Workspace',
                'slug' => $actor->organization?->slug ?? '',
                'tagline' => $actor->organization?->tagline,
                'logo_url' => $actor->organization?->logo_url,
                'address' => $actor->organization?->address,
                'phone' => $actor->organization?->phone,
                'email' => $actor->organization?->email,
                'website' => $actor->organization?->website,
                'registration_number' => $actor->organization?->registration_number,
                'signatory_name' => $actor->organization?->signatory_name,
                'signatory_title' => $actor->organization?->signatory_title,
            ],
            'memberInfo' => [
                'name' => $actor->user?->name ?? 'Employee',
                'job_title' => $actor->job_title,
                'department' => $actor->department?->name,
                'branch' => $actor->branch?->name,
                'joined_at' => $actor->joined_at?->format('Y-m-d'),
            ],
        ]);
    }
}