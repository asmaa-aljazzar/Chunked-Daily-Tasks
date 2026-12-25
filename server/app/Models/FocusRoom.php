<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FocusRoom extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'members' => 'array', 'settings' => 'array', 'ends_at' => 'integer',
            'voice_open' => 'boolean', 'chat_open' => 'boolean', 'messages' => 'array', 'voice_members' => 'array',
            'member_limit' => 'integer', 'task_lists' => 'array', 'focus_tracking' => 'array',
        ];
    }
}
