<?php

namespace App\Services;

use App\Models\FocusRoom;
use App\Models\FocusRoomMembership;
use App\Models\User;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;

class RoomMemberships
{
    public function reconcile(FocusRoom $room): void
    {
        $cutoff = now()->subSeconds(config('focus_rooms.reconnect_seconds', 90));
        $room->activeMemberships()->where('last_seen_at', '<', $cutoff)->update([
            'left_at' => now(), 'exit_reason' => 'timeout', 'media_connected' => false,
            'camera_published' => false, 'microphone_published' => false,
        ]);
        if (config('focus_rooms.media.paused')) {
            $room->activeMemberships()->whereNotNull('camera_deadline')->update(['camera_deadline' => null]);
        } else $room->activeMemberships()->whereNotNull('camera_deadline')->where('camera_deadline', '<=', now())
            ->where('camera_published', false)->update([
                'left_at' => now(), 'exit_reason' => 'camera_required', 'media_connected' => false,
            ]);
        $this->refreshCache($room);
    }

    public function refreshCache(FocusRoom $room): void
    {
        $members = $room->activeMemberships()->orderBy('joined_at')->orderBy('id')->pluck('user_id')->all();
        $room->members = $members;
        $previousVoice = $room->voice_members ?? [];
        $voice = array_filter($previousVoice, fn ($peer, $userId) => in_array((int) $userId, $members, true) && $peer['seen'] > now()->timestamp - 18, ARRAY_FILTER_USE_BOTH);
        $room->voice_members = $voice;
        $removedTokens = array_values(array_diff(array_column($previousVoice, 'token'), array_column($voice, 'token')));
        if ($removedTokens) DB::table('focus_room_signals')->where('focus_room_id', $room->id)
            ->where(fn ($query) => $query->whereIn('sender', $removedTokens)->orWhereIn('recipient', $removedTokens))->delete();
        if (!$room->is_fixed && !in_array($room->host_id, $members, true)) $room->host_id = $members[0] ?? null;
        if ($room->isDirty()) $room->save();
    }

    public function admit(FocusRoom $room, User $user): FocusRoomMembership
    {
        $this->reconcile($room);
        $membership = $room->memberships()->where('user_id', $user->id)->first();
        if ($membership && !$membership->left_at) {
            $membership->update(['last_seen_at' => now()]);
            return $membership;
        }
        abort_if($membership?->exit_reason === 'removed', 403, 'You were removed from this room by the owner.');
        abort_if(count($room->members) >= $room->member_limit, 409, 'This room is full.');
        $wasEmpty = count($room->members) === 0;
        $membership = $room->memberships()->updateOrCreate(['user_id' => $user->id], [
            'media_identity' => (string) Str::uuid(), 'media_session' => null, 'media_token_issued_at' => null,
            'joined_at' => now(), 'last_seen_at' => now(), 'left_at' => null, 'exit_reason' => null,
            'media_connected' => false, 'camera_published' => false, 'microphone_published' => false,
            'camera_deadline' => !config('focus_rooms.media.paused') && $room->camera_policy === 'required' ? now()->addSeconds(config('focus_rooms.camera_grace_seconds', 60)) : null,
        ]);
        if ($room->is_fixed && $wasEmpty) {
            $room->phase = 'focus';
            $room->remaining = $room->settings['focus'] * 60;
            $room->ends_at = now()->timestamp + $room->remaining;
            $room->focus_tracking = [];
        }
        $this->refreshCache($room);
        return $membership;
    }

    public function touch(FocusRoom $room, User $user): FocusRoomMembership
    {
        $membership = $room->memberships()->where('user_id', $user->id)->first();
        abort_if($membership?->exit_reason === 'removed', 403, 'You were removed from this room by the owner.');
        if ($membership?->left_at && $membership->exit_reason === 'timeout') return $this->admit($room, $user);
        abort_unless($membership && !$membership->left_at, 404, 'You are no longer a member of this room.');
        $membership->update(['last_seen_at' => now()]);
        return $membership;
    }

    public function remove(FocusRoom $room, int $userId): string
    {
        abort_if($userId === (int) $room->host_id, 422, 'The owner cannot remove themselves. Leave or transfer ownership instead.');
        $membership = $room->activeMemberships()->where('user_id', $userId)->firstOrFail();
        $identity = $membership->media_identity;
        $membership->update([
            'left_at' => now(), 'exit_reason' => 'removed', 'media_connected' => false,
            'camera_published' => false, 'microphone_published' => false,
            'media_session' => null, 'media_token_issued_at' => null, 'camera_deadline' => null,
        ]);
        $this->refreshCache($room);
        return $identity;
    }

    public function leave(FocusRoom $room, User $user, ?int $transferTo = null): void
    {
        $this->touch($room, $user)->update([
            'left_at' => now(), 'exit_reason' => 'left', 'media_connected' => false,
            'camera_published' => false, 'microphone_published' => false, 'media_session' => null,
        ]);
        if ($room->host_id === $user->id && $transferTo !== null) {
            abort_unless($room->activeMemberships()->where('user_id', $transferTo)->exists(), 422, 'Choose a participant who is still in the room.');
            $room->host_id = $transferTo;
        }
        $this->refreshCache($room);
    }
}
