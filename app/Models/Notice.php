<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Notice extends Model
{
    protected $fillable = [
        'org_id',
        'author_member_id',
        'title',
        'body',
        'category',
        'priority',
        'is_pinned',
        'requires_acknowledgment',
        'target_branch_id',
        'target_department_id',
        'attachment_path',
        'attachment_name',
        'published_at',
    ];

    protected $appends = [
        'reference_code',
        'attachment_url',
    ];

    protected function casts(): array
    {
        return [
            'is_pinned' => 'boolean',
            'requires_acknowledgment' => 'boolean',
            'published_at' => 'datetime',
        ];
    }

    public function getReferenceCodeAttribute(): string
    {
        $year = $this->published_at ? $this->published_at->format('Y') : now()->format('Y');

        return 'NTC-' . $year . '-' . str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function getAttachmentUrlAttribute(): ?string
    {
        if (! $this->attachment_path) {
            return null;
        }

        return "/notices/{$this->id}/attachment";
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'org_id');
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'author_member_id');
    }

    public function targetBranch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'target_branch_id');
    }

    public function targetDepartment(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'target_department_id');
    }

    public function acknowledgments(): HasMany
    {
        return $this->hasMany(NoticeAcknowledgment::class, 'notice_id');
    }
}
