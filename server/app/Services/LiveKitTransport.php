<?php

namespace App\Services;

use App\Models\FocusRoom;
use App\Models\FocusRoomMembership;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Cache;

class LiveKitTransport
{
    public function __construct(private MediaTokenSigner $signer) {}

    public function configured(): bool
    {
        return (bool) config('focus_rooms.media.enabled') && $this->signer->available()
            && (bool) config('focus_rooms.media.api_key') && (bool) config('focus_rooms.media.api_secret');
    }

    public function name(FocusRoom $room): string { return 'chunked_'.$room->media_room; }

    public function ready(): bool
    {
        return !config('focus_rooms.media.paused') && $this->configured() && (int) Cache::get('study-media:watchdog', 0) >= now()->timestamp - 15;
    }

    public function claims(string $identity, array $video): array
    {
        return [
            'iss' => config('focus_rooms.media.api_key'), 'sub' => $identity,
            'iat' => now()->timestamp, 'nbf' => now()->timestamp - 5,
            'exp' => now()->timestamp + max(30, min(120, (int) config('focus_rooms.media.token_seconds', 60))),
            'video' => $video,
        ];
    }

    public function permissions(FocusRoom $room, FocusRoomMembership $member): array
    {
        $sources = [];
        if ($room->voice_open) $sources[] = 'microphone';
        if ($room->camera_policy !== 'disabled') $sources[] = 'camera';
        return [
            'canPublish' => count($sources) > 0, 'canPublishSources' => $sources,
            'canSubscribe' => $room->camera_policy !== 'required' || $member->camera_published,
            'canPublishData' => false, 'canUpdateOwnMetadata' => false,
        ];
    }

    public function token(FocusRoom $room, FocusRoomMembership $member): string
    {
        abort_unless(!config('focus_rooms.media.paused') && $this->configured(), 503, 'Room media is temporarily paused.');
        return $this->signer->sign($this->claims($member->media_identity, [
            'roomJoin' => true, 'room' => $this->name($room), ...$this->permissions($room, $member),
        ]));
    }

    public function rpc(string $method, string $roomName, array $payload = []): array
    {
        abort_unless($this->configured(), 503, 'Media is unavailable.');
        $grant = match ($method) {
            'CreateRoom', 'DeleteRoom' => ['roomCreate' => true],
            'ListRooms' => ['roomList' => true],
            default => ['roomAdmin' => true, 'room' => $roomName],
        };
        $token = $this->signer->sign($this->claims('chunked-server', $grant));
        $base = rtrim(config('focus_rooms.media.server_url'), '/');
        // Twirp expects a JSON message object, including {} for an empty request.
        // PHP encodes an empty array as [], which LiveKit rejects before dispatch.
        $response = Http::acceptJson()->withToken($token)->connectTimeout(2)->timeout(5)
            ->withBody(json_encode((object) $payload, JSON_THROW_ON_ERROR), 'application/json')
            ->send('POST', $base.'/twirp/livekit.RoomService/'.$method);
        // Cloud rooms and participants may disappear between ListRooms,
        // ListParticipants, and a permission/removal request. A verified
        // Twirp not_found for that particular room/participant is harmless;
        // don't invalidate the entire media watchdog for a normal departure.
        if ($method === 'DeleteRoom' && $response->status() === 404) return [];
        if (in_array($method, ['ListParticipants', 'UpdateParticipant', 'RemoveParticipant'], true)
            && $response->status() === 404 && $response->json('code') === 'not_found') return [];
        $response->throw();
        return $response->json() ?? [];
    }

    public function create(FocusRoom $room): void
    {
        $this->rpc('CreateRoom', $this->name($room), [
            'name' => $this->name($room), 'max_participants' => $room->member_limit,
            'empty_timeout' => 90, 'departure_timeout' => 30,
        ]);
    }

    public function update(FocusRoom $room, FocusRoomMembership $member): void
    {
        $permissions = $this->permissions($room, $member);
        // Twirp JSON uses protobuf enum names for track sources.
        $permissions['canPublishSources'] = array_map(fn ($source) => strtoupper($source), $permissions['canPublishSources']);
        $this->rpc('UpdateParticipant', $this->name($room), [
            'room' => $this->name($room), 'identity' => $member->media_identity,
            'permission' => $permissions,
        ]);
    }

    public function remove(FocusRoom $room, string $identity): void
    {
        $this->rpc('RemoveParticipant', $this->name($room), ['room' => $this->name($room), 'identity' => $identity]);
    }

    public function delete(string $name): void { $this->rpc('DeleteRoom', $name, ['room' => $name]); }
}
