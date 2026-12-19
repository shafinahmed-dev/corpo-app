<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NoticeAcknowledgment extends Model
{
    protected $fillable = [
        'notice_id',
        'member_id',
        'acknowledged_at',
    ];

    protected function casts(): array
    {
        return [
            'acknowledged_at' => 'datetime',
        ];
    }

    public function notice(): BelongsTo
    {
        return $this->belongsTo(Notice::class, 'notice_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'member_id');
    }
}
