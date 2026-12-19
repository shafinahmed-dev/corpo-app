<?php

namespace Database\Seeders;

use App\Models\ExpenseClaim;
use App\Models\FieldCheckin;
use App\Models\HelpDeskTicket;
use App\Models\LeaveType;
use App\Models\Notice;
use App\Models\OfficialLetterRequest;
use App\Models\Organization;
use App\Models\OrgMember;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $org = Organization::firstOrCreate(
            ['slug' => 'task-dnc'],
            [
                'name' => 'TASK Design & Consultancy',
                'tagline' => 'Architectural & Construction Firm',
                'logo_path' => 'workspace-logos/org-2/qFaZsnqEzCHmKsfEhYwWBhNdtzPFPwXaphN1rQf7.png',
                'address' => 'House 12, Road 5E, Uttara Sector 11 Park, Dhaka',
                'signatory_name' => 'TASK Design & Consultancy',
                'signatory_title' => 'Managing Director',
                'default_duty_start' => '09:00',
                'default_duty_end' => '18:00',
                'default_duty_hours' => 9,
                'leave_defaults_seeded' => true,
            ]
        );

        // Leave Types (36 days total)
        $leaveTypes = [
            ['code' => 'CL', 'name' => 'Casual Leave', 'annual_days' => 10, 'is_paid' => true, 'color' => '#2563EB'],
            ['code' => 'SL', 'name' => 'Sick Leave', 'annual_days' => 14, 'is_paid' => true, 'color' => '#4E92A6'],
            ['code' => 'AL', 'name' => 'Annual Leave', 'annual_days' => 12, 'is_paid' => true, 'color' => '#141416'],
        ];

        foreach ($leaveTypes as $lt) {
            LeaveType::firstOrCreate(
                ['org_id' => $org->id, 'code' => $lt['code']],
                [...$lt, 'org_id' => $org->id, 'is_active' => true]
            );
        }

        // Users (password for both: password123)
        $shafin = User::firstOrCreate(
            ['email' => 'shafin@gmail.com'],
            [
                'name' => 'Shafin Ahmed',
                'password' => Hash::make('password123'),
                'email_verified_at' => now(),
            ]
        );
        $shafin->forceFill(['active_org_id' => $org->id])->save();

        $rezaul = User::firstOrCreate(
            ['email' => 'rezaul@gmail.com'],
            [
                'name' => 'Rezaul Islam',
                'password' => Hash::make('password123'),
                'email_verified_at' => now(),
            ]
        );
        $rezaul->forceFill(['active_org_id' => $org->id])->save();

        // Org Members (Shafin set as Rezaul's Direct Manager so reporting links work too)
        $shafinMember = OrgMember::firstOrCreate(
            ['org_id' => $org->id, 'user_id' => $shafin->id],
            [
                'job_title' => 'Workspace Owner',
                'joined_at' => '2026-05-11',
                'duty_start_time' => '09:00',
                'duty_end_time' => '18:00',
                'duty_hours' => 9,
                'badges' => ['ORG_OWNER', 'HR_ADMIN'],
                'is_active' => true,
            ]
        );

        $rezaulMember = OrgMember::firstOrCreate(
            ['org_id' => $org->id, 'user_id' => $rezaul->id],
            [
                'manager_id' => $shafinMember->id,
                'job_title' => 'Marketing Executive',
                'joined_at' => '2026-04-01',
                'duty_start_time' => '09:00',
                'duty_end_time' => '18:00',
                'duty_hours' => 9,
                'badges' => [],
                'is_active' => true,
            ]
        );

        // Sample Activity (matches your prior workspace records)
        FieldCheckin::firstOrCreate(
            ['org_id' => $org->id, 'member_id' => $rezaulMember->id, 'site_name' => 'Priyanka Runway City'],
            [
                'purpose' => 'Client Visit',
                'latitude' => 23.8759,
                'longitude' => 90.3795,
                'accuracy_meters' => 18,
                'location_label' => 'Priyanka Runway City, Uttara, Dhaka',
                'consent_given' => true,
                'checked_in_at' => '2026-12-12 12:02:00',
            ]
        );

        ExpenseClaim::firstOrCreate(
            ['org_id' => $org->id, 'member_id' => $rezaulMember->id, 'title' => 'Barakah Condominium Client Meeting'],
            [
                'claim_date' => '2026-12-12',
                'items' => [['label' => 'Transport', 'amount' => 700]],
                'total_amount' => 700,
                'status' => 'paid',
                'reviewed_by_member_id' => $shafinMember->id,
                'reviewed_at' => '2026-12-12 15:00:00',
            ]
        );

        OfficialLetterRequest::firstOrCreate(
            ['org_id' => $org->id, 'reference_code' => 'CRP-2026-Q1NGE'],
            [
                'member_id' => $rezaulMember->id,
                'letter_type' => 'experience_letter',
                'language' => 'en',
                'purpose' => 'Please provide me my Experience Letter',
                'status' => 'issued',
                'issued_by_member_id' => $shafinMember->id,
                'issued_at' => '2026-12-12 16:00:00',
            ]
        );

        Notice::firstOrCreate(
            ['org_id' => $org->id, 'title' => 'New Years Leave'],
            [
                'author_member_id' => $shafinMember->id,
                'body' => 'Happy New Year',
                'category' => 'holiday',
                'priority' => 'normal',
                'is_pinned' => false,
                'requires_acknowledgment' => true,
                'published_at' => '2026-12-15 09:46:00',
            ]
        );

        HelpDeskTicket::firstOrCreate(
            ['org_id' => $org->id, 'member_id' => $rezaulMember->id, 'subject' => 'Office Wi-Fi Access'],
            [
                'category' => 'it',
                'description' => 'Need updated Wi-Fi password for the conference room.',
                'priority' => 'normal',
                'is_anonymous' => false,
                'status' => 'resolved',
                'resolved_by_member_id' => $shafinMember->id,
                'resolution_note' => 'Updated credentials shared.',
                'resolved_at' => '2026-12-14 11:00:00',
            ]
        );
    }
}