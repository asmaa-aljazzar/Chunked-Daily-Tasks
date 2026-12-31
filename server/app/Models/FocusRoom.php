<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FocusRoom extends Model
{
    protected $guarded = ['id'];

    protected static function booted(): void
    {
        static::creating(function ($room) {
            $room->media_room ??= (string) \Illuminate\Support\Str::uuid();
            if (\Illuminate\Support\Facades\Schema::hasColumn('focus_rooms', 'join_code')) $room->join_code ??= \App\Services\RoomCode::generate();
        });
        static::created(function ($room) {
            foreach ($room->members ?? [] as $userId) {
                $room->memberships()->firstOrCreate(['user_id' => $userId], [
                    'media_identity' => (string) \Illuminate\Support\Str::uuid(), 'joined_at' => now(), 'last_seen_at' => now(),
                ]);
            }
        });
        static::deleted(function ($room) {
            $background = $room->background;
            if (!empty($background['asset'])) \Illuminate\Support\Facades\DB::afterCommit(fn () => \Illuminate\Support\Facades\Storage::disk('local')->delete("room-backgrounds/{$room->id}/{$background['asset']}.{$background['extension']}"));
        });
    }

    public function memberships() { return $this->hasMany(FocusRoomMembership::class); }
    public function host() { return $this->belongsTo(User::class, 'host_id'); }
    public function activeMemberships() { return $this->memberships()->whereNull('left_at'); }
    public function chatMessages() { return $this->hasMany(FocusRoomMessage::class); }

    protected function casts(): array
    {
        return [
            'members' => 'array', 'settings' => 'array', 'ends_at' => 'integer',
            'voice_open' => 'boolean', 'chat_open' => 'boolean', 'messages' => 'array', 'voice_members' => 'array',
            'member_limit' => 'integer', 'task_lists' => 'array', 'focus_tracking' => 'array',
            'expires_at' => 'datetime', 'last_activity_at' => 'datetime',
            'is_fixed' => 'boolean', 'policy_revision' => 'integer',
            'background' => 'array', 'watch_state' => 'array',
        ];
    }
}
