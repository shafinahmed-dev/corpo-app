<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LeaveRequest extends Model
{
    protected $fillable = [
        'org_id',
        'member_id',
        'leave_type_id',
        'start_date',
        'end_date',
        'days_count',
        'reason',
        'attachment_path',
        'attachment_name',
        'status',
        'reviewed_by_member_id',
        'reviewed_at',
        'reviewer_note',
    ];

    protected $appends = [
        'attachment_url',
        'reference_code',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'days_count' => 'float',
            'reviewed_at' => 'datetime',
        ];
    }

    public function getReferenceCodeAttribute(): string
    {
        $year = $this->start_date ? $this->start_date->format('Y') : now()->format('Y');

        return 'LVE-' . $year . '-' . str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function getAttachmentUrlAttribute(): ?string
    {
        if (! $this->attachment_path) {
            return null;
        }

        return "/leave/requests/{$this->id}/attachment";
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'org_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'member_id');
    }

    public function leaveType(): BelongsTo
    {
        return $this->belongsTo(LeaveType::class, 'leave_type_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'reviewed_by_member_id');
    }
}