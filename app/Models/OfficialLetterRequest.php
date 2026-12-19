<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OfficialLetterRequest extends Model
{
    protected $fillable = [
        'org_id',
        'member_id',
        'letter_type',
        'language',
        'purpose',
        'reference_code',
        'status',
        'issued_by_member_id',
        'issued_at',
        'custom_body',
    ];

    protected function casts(): array
    {
        return [
            'issued_at' => 'datetime',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'org_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'member_id');
    }

    public function issuer(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'issued_by_member_id');
    }
}
