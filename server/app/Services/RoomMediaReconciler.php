<?php

namespace App\Services;

use App\Models\FocusRoom;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class RoomMediaReconciler
{
    private array $applied = [];
    public function __construct(private LiveKitTransport $media, private RoomMemberships $memberships) {}

    public function tick(): void
    {
        abort_unless($this->media->configured(), 503, 'Configure the local media dependencies first.');
        $remoteRooms = $this->media->rpc('ListRooms', '', [])['rooms'] ?? [];
        if (config('focus_rooms.media.paused')) {
            // Remove ephemeral media sessions; Laravel room records and policies remain intact.
            foreach ($remoteRooms as $remote) {
                $name = $remote['name'] ?? '';
                if (str_starts_with($name, 'chunked_')) $this->media->delete($name);
            }
            DB::table('focus_room_memberships')->where(function ($query) {
                $query->whereNotNull('media_session')->orWhereNotNull('camera_deadline')->orWhere('media_connected', true)->orWhere('camera_published', true)->orWhere('microphone_published', true);
            })->update(['media_session' => null, 'media_token_issued_at' => null, 'media_connected' => false, 'camera_published' => false, 'microphone_published' => false, 'camera_deadline' => null]);
            Cache::forget('study-media:watchdog');
            $this->applied = [];
            return;
        }
        $activeKeys = [];
        foreach ($remoteRooms as $remote) {
            $name = $remote['name'] ?? '';
            if (!str_starts_with($name, 'chunked_')) continue;
            $room = FocusRoom::where('media_room', substr($name, 8))->first();
            if (!$room || ($room->expires_at && $room->expires_at->isPast())) { $this->media->delete($name); continue; }
            $participants = $this->media->rpc('ListParticipants', $name, ['room' => $name])['participants'] ?? [];
            DB::transaction(function () use ($room, $name, $participants, &$activeKeys) {
                $locked = FocusRoom::lockForUpdate()->find($room->id);
                // Never apply an old network snapshot after an owner changed the media epoch.
                if (!$locked || $this->media->name($locked) !== $name || ($locked->expires_at && $locked->expires_at->isPast())) {
                    $this->media->delete($name);
                    return;
                }
                $seen = [];
                foreach ($participants as $participant) {
                    $identity = $participant['identity'] ?? '';
                    $seen[] = $identity;
                    $member = $locked->activeMemberships()->where('media_identity', $identity)->whereNotNull('media_session')->first();
                    if (!$member || $member->last_seen_at->lt(now()->subSeconds(config('focus_rooms.reconnect_seconds', 90)))) {
                        $this->media->remove($locked, $identity);
                        continue;
                    }
                    $tracks = $participant['tracks'] ?? [];
                    $camera = collect($tracks)->contains(fn ($track) => in_array($track['source'] ?? null, ['CAMERA', 'camera', 1], true) && empty($track['muted']));
                    $microphone = collect($tracks)->contains(fn ($track) => in_array($track['source'] ?? null, ['MICROPHONE', 'microphone', 2], true) && empty($track['muted']));
                    $member->media_connected = true;
                    $member->camera_published = $camera;
                    $member->microphone_published = $microphone;
                    if ($locked->camera_policy === 'required') $member->camera_deadline = $camera ? null : ($member->camera_deadline ?? now()->addSeconds(60));
                    if ($member->camera_deadline?->isPast() && !$camera) {
                        $member->forceFill(['left_at' => now(), 'exit_reason' => 'camera_required', 'media_connected' => false])->save();
                        $this->media->remove($locked, $identity);
                        continue;
                    }
                    if ($member->isDirty()) $member->save();
                    $key = $name.':'.$identity;
                    $activeKeys[$key] = true;
                    $signature = hash('sha256', json_encode([$participant['sid'] ?? '', $this->media->permissions($locked, $member)]));
                    if (($this->applied[$key] ?? null) !== $signature) {
                        $this->media->update($locked, $member);
                        $this->applied[$key] = $signature;
                    }
                }
                $locked->activeMemberships()->whereNotIn('media_identity', $seen)->update(['media_connected' => false, 'camera_published' => false, 'microphone_published' => false]);
                if ($locked->camera_policy === 'required') $locked->activeMemberships()->whereNotIn('media_identity', $seen)->whereNull('camera_deadline')->update(['camera_deadline' => now()->addSeconds(config('focus_rooms.camera_grace_seconds', 60))]);
                $this->memberships->reconcile($locked);
            });
        }
        $this->applied = array_intersect_key($this->applied, $activeKeys);
        Cache::put('study-media:watchdog', now()->timestamp, now()->addSeconds(20));
    }
}
