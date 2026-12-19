<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FieldCheckin extends Model
{
    protected $fillable = [
        'org_id',
        'member_id',
        'site_name',
        'purpose',
        'latitude',
        'longitude',
        'accuracy_meters',
        'location_label',
        'consent_given',
        'photo_path',
        'photo_name',
        'checked_in_at',
    ];

    protected $appends = [
        'photo_url',
        'reference_code',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'accuracy_meters' => 'integer',
            'consent_given' => 'boolean',
            'checked_in_at' => 'datetime',
        ];
    }

    public function getReferenceCodeAttribute(): string
    {
        $year = $this->checked_in_at ? $this->checked_in_at->format('Y') : now()->format('Y');

        return 'CHK-' . $year . '-' . str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function getPhotoUrlAttribute(): ?string
    {
        if (! $this->photo_path) {
            return null;
        }

        return "/services/checkins/{$this->id}/photo";
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'org_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'member_id');
    }
}