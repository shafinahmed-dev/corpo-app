<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExpenseClaim extends Model
{
    protected $fillable = [
        'org_id',
        'member_id',
        'title',
        'claim_date',
        'items',
        'total_amount',
        'receipt_path',
        'receipt_name',
        'status',
        'reviewed_by_member_id',
        'reviewed_at',
        'reviewer_note',
    ];

    protected $appends = [
        'receipt_url',
        'reference_code',
    ];

    protected function casts(): array
    {
        return [
            'claim_date' => 'date:Y-m-d',
            'items' => 'array',
            'total_amount' => 'float',
            'reviewed_at' => 'datetime',
        ];
    }

    public function getReferenceCodeAttribute(): string
    {
        $year = $this->claim_date ? $this->claim_date->format('Y') : now()->format('Y');

        return 'EXP-' . $year . '-' . str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function getReceiptUrlAttribute(): ?string
    {
        if (! $this->receipt_path) {
            return null;
        }

        return "/services/expenses/{$this->id}/receipt";
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'org_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'member_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'reviewed_by_member_id');
    }
}