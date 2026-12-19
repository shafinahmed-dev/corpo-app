<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Organization extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'tagline',
        'logo_path',
        'address',
        'phone',
        'email',
        'website',
        'registration_number',
        'signatory_name',
        'signatory_title',
        'weekend_days',
        'default_duty_start',
        'default_duty_end',
        'default_duty_hours',
        'leave_defaults_seeded',
        'sandwich_leave_enabled',
    ];

    protected $appends = [
        'logo_url',
    ];

    protected function casts(): array
    {
        return [
            'weekend_days' => 'array',
            'default_duty_hours' => 'float',
            'leave_defaults_seeded' => 'boolean',
            'sandwich_leave_enabled' => 'boolean',
        ];
    }

    public function getLogoUrlAttribute(): ?string
    {
        if (! $this->logo_path) {
            return null;
        }

        $version = $this->updated_at ? $this->updated_at->timestamp : time();

        return "/workspace/logo?v={$version}";
    }

    /**
     * @return array<int, string>
     */
    public function weekendDays(): array
    {
        return is_array($this->weekend_days)
            ? $this->weekend_days
            : ['friday', 'saturday'];
    }

    public function members(): HasMany
    {
        return $this->hasMany(OrgMember::class, 'org_id');
    }

    public function branches(): HasMany
    {
        return $this->hasMany(Branch::class, 'org_id');
    }

    public function departments(): HasMany
    {
        return $this->hasMany(Department::class, 'org_id');
    }

    public function leaveTypes(): HasMany
    {
        return $this->hasMany(LeaveType::class, 'org_id');
    }

    public function holidays(): HasMany
    {
        return $this->hasMany(OrgHoliday::class, 'org_id');
    }

    public function leaveRequests(): HasMany
    {
        return $this->hasMany(LeaveRequest::class, 'org_id');
    }

    public function notices(): HasMany
    {
        return $this->hasMany(Notice::class, 'org_id');
    }
}