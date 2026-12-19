<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ChatRead extends Model
{
    protected $fillable = [
        'org_id',
        'member_id',
        'channel_key',
        'last_read_message_id',
    ];

    protected function casts(): array
    {
        return [
            'last_read_message_id' => 'integer',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(OrgMember::class, 'member_id');
    }
}
