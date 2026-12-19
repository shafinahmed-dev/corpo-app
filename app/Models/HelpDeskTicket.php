<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HelpDeskTicket extends Model
{
    protected $fillable = [
        'org_id',
        'member_id',
        'category',
        'subject',
        'description',
        'priority',
        'is_anonymous',
        'status',
        'resolved_by_member_id',
        'resolution_note',
        'resolved_at',
    ];

    protected $appends = [
        'reference_code',
    ];

    protected function casts(): array
    {
        return [
            'is_anonymous' => 'boolean',
            'resolved_at' => 'datetime',
        ];
    }

    public function getReferenceCodeAttribute(): string
    {
        $year = $this->created_at ? $this->created_at->format('Y') : now()->format('Y');

        return 'TCK-' . $year . '-' . str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'org_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'member_id');
    }

    public function resolver(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'resolved_by_member_id');
    }
}