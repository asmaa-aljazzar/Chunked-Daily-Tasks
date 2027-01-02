<?php

namespace App\Http\Controllers;

use App\Models\FocusRoom;
use App\Services\LiveKitTransport;
use App\Services\MediaTokenSigner;
use App\Services\RoomMemberships;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RoomMediaController extends Controller
{
    public function token(Request $request, string $invite, LiveKitTransport $media)
    {
        $input = $request->validate(['session' => 'required|uuid', 'epoch' => 'required|uuid', 'takeover' => 'sometimes|boolean']);
        abort_unless($media->ready(), 503, 'The local media service or policy worker is unavailable.');
        return DB::transaction(function () use ($request, $invite, $input, $media) {
            $room = $this->room($invite);
            abort_unless($room->media_room === $input['epoch'], 409, 'Room permissions changed. Refresh the connection.');
            app(RoomMemberships::class)->reconcile($room);
            $member = app(RoomMemberships::class)->touch($room, $request->user());
            if ($member->media_session && $member->media_session !== $input['session']) {
                $reserved = $member->media_connected || $member->media_token_issued_at?->gt(now()->subSeconds(90));
                abort_if($reserved && empty($input['takeover']), 409, 'Room media is already open in another tab.');
                // Only an explicit reconnect can replace an active reservation.
                // Rotate the identity so an old token or delayed leave cannot remove the new connection.
                try { $media->remove($room, $member->media_identity); }
                catch (\Throwable) { abort(503, 'Room media could not reconnect. Try again.'); }
                $member->update([
                    'media_identity' => (string) Str::uuid(), 'media_connected' => false,
                    'camera_published' => false, 'microphone_published' => false,
                    'camera_deadline' => $room->camera_policy === 'required' ? now()->addSeconds(config('focus_rooms.camera_grace_seconds', 60)) : null,
                ]);
            }
            $member->update(['media_session' => $input['session'], 'media_token_issued_at' => now()]);
            try { $media->create($room); $token = $media->token($room, $member); }
            catch (\Throwable) { abort(503, 'Room media could not connect. Check the local media server and try again.'); }
            return response()->json([
                'url' => config('focus_rooms.media.public_url'), 'token' => $token,
                'identity' => $member->media_identity, 'epoch' => $room->media_room,
            ])->header('Cache-Control', 'private, no-store');
        });
    }

    public function leave(Request $request, string $invite, LiveKitTransport $media)
    {
        $input = $request->validate(['session' => 'required|uuid', 'epoch' => 'required|uuid']);
        $identity = null;
        $room = DB::transaction(function () use ($request, $invite, $input, &$identity) {
            $room = $this->room($invite);
            if ($room->media_room !== $input['epoch']) return $room;
            $member = $room->activeMemberships()->where('user_id', $request->user()->id)->where('media_session', $input['session'])->first();
            if ($member) {
                $identity = $member->media_identity;
                $member->update([
                    'media_session' => null, 'media_token_issued_at' => null, 'media_connected' => false,
                    'camera_published' => false, 'microphone_published' => false,
                    'camera_deadline' => !config('focus_rooms.media.paused') && $room->camera_policy === 'required' ? now()->addSeconds(60) : null,
                ]);
            }
            return $room;
        });
        if ($identity && $media->configured()) {
            try { $media->remove($room, $identity); } catch (\Throwable) { /* Watchdog retries. */ }
        }
        return response()->noContent();
    }

    private function room(string $invite): FocusRoom
    {
        return FocusRoom::where(strlen($invite) === 6 ? 'join_code' : 'invite', $invite)->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->lockForUpdate()->firstOrFail();
    }

    public function webhook(Request $request, MediaTokenSigner $signer, LiveKitTransport $media)
    {
        abort_unless($media->configured(), 503);
        $body = $request->getContent();
        abort_if(strlen($body) > 65536, 413);
        $authorization = preg_replace('/^Bearer\s+/i', '', $request->header('Authorization', ''));
        abort_if(strlen($authorization) > 8192, 401);
        $signer->webhook($authorization, $body);
        try { $event = json_decode($body, true, 32, JSON_THROW_ON_ERROR); }
        catch (\JsonException) { abort(400, 'Invalid media event.'); }
        abort_unless(is_array($event), 400);
        $id = hash('sha256', $body);
        if (Cache::has('study-event:'.$id)) return response()->noContent();
        $name = data_get($event, 'room.name', '');
        abort_unless(is_string($name) && str_starts_with($name, 'chunked_'), 400);
        if (config('focus_rooms.media.paused')) {
            if (!in_array($event['event'] ?? '', ['room_finished', 'participant_left', 'participant_connection_aborted'], true)) {
                try { $media->delete($name); } catch (\Throwable) { /* Watchdog retries. */ }
            }
            return response()->noContent();
        }
        $room = FocusRoom::where('media_room', substr($name, 8))->first();
        if (!$room || ($room->expires_at && $room->expires_at->isPast())) {
            if (str_starts_with($name, 'chunked_')) { try { $media->delete($name); } catch (\Throwable) {} }
            return response()->noContent();
        }
        $identity = data_get($event, 'participant.identity');
        $member = $room->activeMemberships()->where('media_identity', $identity)->whereNotNull('media_session')->first();
        if (!$member) {
            if ($identity) { try { $media->remove($room, $identity); } catch (\Throwable) {} }
            return response()->noContent();
        }
        $kind = $event['event'] ?? '';
        $source = data_get($event, 'track.source');
        $camera = in_array($source, ['CAMERA', 'camera', 1], true);
        $microphone = in_array($source, ['MICROPHONE', 'microphone', 2], true);
        if ($kind === 'participant_joined') $member->media_connected = true;
        if ($kind === 'participant_left' || $kind === 'participant_connection_aborted') {
            $member->media_connected = false;
            $member->camera_published = false;
            $member->microphone_published = false;
        }
        if (in_array($kind, ['track_published', 'track_unpublished'], true)) {
            if ($camera) $member->camera_published = $kind === 'track_published';
            if ($microphone) $member->microphone_published = $kind === 'track_published';
        }
        if ($room->camera_policy === 'required') {
            $member->camera_deadline = $member->camera_published ? null : ($member->camera_deadline ?? now()->addSeconds(60));
        }
        $member->save();
        if ($kind !== 'participant_left' && $kind !== 'participant_connection_aborted') {
            try { $media->update($room, $member); } catch (\Throwable) { /* Watchdog reconciles permissions. */ }
        }
        Cache::put('study-event:'.$id, true, now()->addMinutes(10));
        return response()->noContent();
    }
}
