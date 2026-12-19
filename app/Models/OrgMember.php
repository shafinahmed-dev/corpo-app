<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class OrgMember extends Model
{
    protected $fillable = [
        'org_id',
        'user_id',
        'branch_id',
        'department_id',
        'manager_id',
        'job_title',
        'joined_at',
        'duty_start_time',
        'duty_end_time',
        'duty_hours',
        'badges',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'joined_at' => 'date:Y-m-d',
            'duty_hours' => 'float',
            'badges' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'org_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'department_id');
    }

    public function manager(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'manager_id');
    }

    public function directReports(): HasMany
    {
        return $this->hasMany(OrgMember::class, 'manager_id');
    }

    public function hasBadge(string $badge): bool
    {
        return in_array($badge, $this->badges ?? [], true);
    }
}
