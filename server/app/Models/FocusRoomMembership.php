<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FocusRoomMembership extends Model
{
    public $timestamps = false;
    protected $guarded = ['id'];
    protected function casts(): array
    {
        return [
            'joined_at' => 'datetime', 'last_seen_at' => 'datetime', 'left_at' => 'datetime', 'camera_deadline' => 'datetime',
            'media_token_issued_at' => 'datetime',
            'media_connected' => 'boolean', 'camera_published' => 'boolean', 'microphone_published' => 'boolean',
        ];
    }
    public function user() { return $this->belongsTo(User::class); }
}
