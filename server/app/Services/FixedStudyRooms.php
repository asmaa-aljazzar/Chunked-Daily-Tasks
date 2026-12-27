<?php

namespace App\Services;

use App\Models\FocusRoom;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class FixedStudyRooms
{
    public function ensure(): void
    {
        foreach (config('focus_rooms.fixed_rooms', []) as $key => $name) {
            $policy = config("focus_rooms.fixed_camera_policies.$key", 'disabled');
            $room = FocusRoom::firstOrCreate(['fixed_key' => $key], [
                'host_id' => null, 'creator_id' => null, 'is_fixed' => true,
                'invite' => Str::random(40), 'name' => $name, 'members' => [],
                'member_limit' => min(200, max(2, (int) config('focus_rooms.rollout_member_limit', 6))),
                'visibility' => 'public', 'camera_policy' => $policy, 'expires_at' => null,
                'last_activity_at' => now(), 'settings' => [
                    'focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 20, 'autoStart' => true,
                ], 'phase' => 'focus', 'remaining' => 1500, 'completed' => 0,
            ]);
            if ($room->camera_policy === $policy) continue;
            // Upgrade existing fixed rooms without interrupting an occupied session.
            DB::transaction(function () use ($room, $policy) {
                $locked = FocusRoom::lockForUpdate()->find($room->id);
                if (!$locked || $locked->camera_policy === $policy || $locked->activeMemberships()
                    ->where('last_seen_at', '>=', now()->subSeconds(config('focus_rooms.reconnect_seconds', 90)))->exists()) return;
                $locked->camera_policy = $policy;
                $locked->media_room = (string) Str::uuid();
                $locked->policy_revision++;
                $locked->voice_members = [];
                $locked->save();
                $locked->activeMemberships()->update([
                    'media_session' => null, 'media_connected' => false, 'camera_published' => false,
                    'microphone_published' => false, 'camera_deadline' => null,
                ]);
                DB::table('focus_room_signals')->where('focus_room_id', $locked->id)->delete();
            });
        }
    }
}
