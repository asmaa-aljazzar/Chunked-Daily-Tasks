<?php

namespace App\Http\Controllers;

use App\Models\FocusRoom;
use App\Models\User;
use App\Services\PlanEntitlements;
use App\Support\FocusHistory;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Ramsey\Uuid\Uuid;

class FocusRoomController extends Controller
{
    public function capabilities(Request $request, PlanEntitlements $entitlements): array
    {
        return [
            'entitlements' => $entitlements->forUser($request->user()),
            'max_room_members' => $entitlements->roomLimit($request->user()),
            'camera_policies' => ['disabled'],
            'voice_member_limit' => 6,
        ];
    }

    public function publicRooms(): array
    {
        $rooms = $this->availableRooms()->where('visibility', 'public')
            ->where('last_activity_at', '>=', now()->subMinutes(config('focus_rooms.public_activity_minutes', 5)))
            ->whereJsonLength('members', '<', DB::raw('member_limit'))
            ->inRandomOrder()->limit(10)->get();
        return ['rooms' => $rooms->map(fn ($room) => $this->summary($room))];
    }

    public function preview(string $invite): array
    {
        $key = strlen($invite) === 6 ? 'join_code' : 'invite';
        $room = $this->availableRooms()->where($key, $invite)->firstOrFail();
        abort_unless(hash_equals((string) $room->{$key}, $invite), 404);
        abort_if($room->memberships()->where('user_id', request()->user()->id)->where('exit_reason', 'removed')->exists(), 403, 'You were removed from this room by the owner.');
        return $this->summary($room);
    }

    protected function availableRooms()
    {
        return FocusRoom::query()->where(fn ($query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    protected function summary(FocusRoom $room): array
    {
        return [
            'invite' => $room->invite, 'name' => $room->name,
            'member_count' => count($room->members), 'member_limit' => $room->member_limit,
            'already_joined' => in_array(request()->user()->id, $room->members, true),
            'visibility' => $room->visibility, 'camera_policy' => $room->camera_policy,
            'expires_at' => $room->expires_at?->toIso8601String(),
        ];
    }

    public function store(Request $request)
    {
        $entitlements = app(PlanEntitlements::class);
        abort_unless($entitlements->forUser($request->user())['rooms']['create'], 403, 'Your plan does not include room creation. You can still join rooms.');
        $input = $request->validate([
            ...$this->timerRules(),
            ...$this->roomRules(),
        ]);
        $limit = $entitlements->roomLimit($request->user());
        abort_if(($input['member_limit'] ?? min(10, $limit)) > $limit, 422, "Your current room limit is $limit participants.");
        abort_if(($input['camera_policy'] ?? 'disabled') !== 'disabled', 422, 'Camera rooms will be available after the local media server is connected.');
        $settings = array_intersect_key($input, $this->timerRules());
        $host = $request->user()->id;
        $room = FocusRoom::create([
            'host_id' => $host, 'creator_id' => $host, 'invite' => Str::random(40), 'members' => [$host],
            'name' => $input['name'] ?? 'Study room', 'member_limit' => $input['member_limit'] ?? min(10, $limit),
            'visibility' => $input['visibility'] ?? 'private', 'camera_policy' => 'disabled',
            'last_activity_at' => now(), 'expires_at' => now()->addHours(config('focus_rooms.lifetime_hours', 12)),
            'settings' => $settings, 'phase' => 'focus', 'remaining' => $settings['focus'] * 60, 'completed' => 0,
        ]);

        return response()->json($this->state($room->refresh()), 201);
    }

    protected function timerRules(): array
    {
        return [
            'focus' => 'required|integer|min:1|max:120',
            'short' => 'required|integer|min:1|max:60',
            'long' => 'required|integer|min:1|max:120',
            'interval' => 'required|integer|min:1|max:12',
            'goal' => 'required|integer|min:1|max:1440',
            'autoStart' => 'required|boolean',
            'scope' => 'sometimes|in:day,chunk', 'cues' => 'sometimes|boolean', 'clockTick' => 'sometimes|boolean',
        ];
    }

    protected function roomRules(): array
    {
        return [
            'name' => 'sometimes|required|string|max:70', 'member_limit' => 'sometimes|required|integer|min:2|max:200',
            'visibility' => 'sometimes|required|in:public,private', 'camera_policy' => 'sometimes|required|in:disabled,optional,required',
        ];
    }

    public function updateTimerSettings(Request $request, string $invite)
    {
        $input = $request->validate([...$this->timerRules(), ...$this->roomRules(), 'camera_policy' => 'prohibited', 'visibility' => 'prohibited']);
        return $this->withRoom($invite, function (FocusRoom $room) use ($request, $input) {
            $this->requireMember($room, $request);
            abort_unless($room->host_id === $request->user()->id, 403);
            $this->advance($room, now()->timestamp);
            $previousLimit = $room->member_limit;
            if (isset($input['member_limit'])) {
                $creator = User::find($room->creator_id ?? $room->host_id);
                $allowance = $creator ? app(PlanEntitlements::class)->roomLimit($creator) : 0;
                abort_if($input['member_limit'] > $room->member_limit && $input['member_limit'] > $allowance, 422, 'The creator plan does not allow that room capacity.');
                abort_if(count($room->members) > $input['member_limit'], 422, 'The limit can’t be lower than the current member count.');
            }
            $settings = array_intersect_key($input, $this->timerRules());
            $remaining = $room->ends_at === null ? $room->remaining : max(0, $room->ends_at - now()->timestamp);
            $elapsed = max(0, $room->settings[$room->phase] * 60 - $remaining);
            $room->remaining = max(0, $settings[$room->phase] * 60 - $elapsed);
            if ($room->ends_at !== null) $room->ends_at = now()->timestamp + $room->remaining;
            $room->settings = $settings;
            $room->fill(array_intersect_key($input, $this->roomRules()))->save();
            if ($room->member_limit !== $previousLimit) $this->capacityChanged($room);
            return $this->state($room);
        });
    }

    protected function capacityChanged(FocusRoom $room): void {}

    public function tasks(Request $request, string $invite)
    {
        $input = $request->validate([
            'scope' => 'required|in:personal,room', 'shared' => 'sometimes|boolean',
            'items' => 'present|array|list|max:40', 'items.*' => 'required|array:id,title,done',
            'items.*.id' => 'required|uuid|distinct', 'items.*.title' => 'required|string|max:160',
            'items.*.done' => 'required|boolean',
        ]);
        return $this->withRoom($invite, function (FocusRoom $room) use ($request, $input) {
            $this->requireMember($room, $request);
            $id = $request->user()->id;
            $forRoom = $input['scope'] === 'room';
            abort_if($forRoom && $room->host_id !== $id, 403);
            $lists = $room->task_lists ?? [];
            $lists[$forRoom ? 'room' : $id] = [
                'items' => $input['items'], 'shared' => $forRoom || (bool) ($input['shared'] ?? false),
            ];
            $room->task_lists = $lists;
            $room->save();
            return $this->state($room);
        });
    }

    public function join(Request $request, string $invite)
    {
        return $this->withRoom($invite, function (FocusRoom $room) use ($request) {
            $id = $request->user()->id;
            if (!in_array($id, $room->members, true)) {
                $members = User::whereIn('id', $room->members)->pluck('id')->all();
                abort_if(count($members) >= $room->member_limit, 409, 'This room is full.');
                $room->members = [...$members, $id];
                $room->save();
            }

            return $this->state($room);
        });
    }

    public function show(Request $request, string $invite)
    {
        return $this->withRoom($invite, function (FocusRoom $room) use ($request) {
            abort_unless(in_array($request->user()->id, $room->members, true), 404);
            $now = now()->timestamp;
            $this->trackFocus($room, $request->user()->id, $request->boolean('following'), $now);
            $this->advance($room, $now);
            return $this->state($room);
        });
    }

    public function timer(Request $request, string $invite)
    {
        $input = $request->validate([
            'action' => 'required|in:start,pause,reset,phase',
            'phase' => 'required_if:action,phase|in:focus,short,long',
        ]);

        return $this->withRoom($invite, function (FocusRoom $room) use ($request, $input) {
            abort_unless(in_array($request->user()->id, $room->members, true), 404);
            abort_unless($room->host_id === $request->user()->id, 403);
            $now = now()->timestamp;
            $previousPhase = $room->phase;
            $this->advance($room, $now);
            switch ($input['action']) {
                case 'start':
                    $room->ends_at ??= $now + $room->remaining;
                    break;
                case 'pause':
                    if ($room->ends_at !== null && $previousPhase === $room->phase) {
                        $room->remaining = max(1, $room->ends_at - $now);
                        $room->ends_at = null;
                        $room->focus_tracking = array_map(fn ($entry) => [...$entry, 'seen' => null], $room->focus_tracking ?? []);
                    }
                    break;
                case 'reset':
                case 'phase':
                    $room->phase = $input['phase'] ?? $room->phase;
                    $room->remaining = $room->settings[$room->phase] * 60;
                    $room->ends_at = null;
                    $room->focus_tracking = [];
                    break;
            }
            $room->save();
            return $this->state($room);
        });
    }

    public function leave(Request $request, string $invite)
    {
        return $this->withRoom($invite, function (FocusRoom $room) use ($request) {
            $this->requireMember($room, $request);
            $id = $request->user()->id;
            $members = User::whereIn('id', array_diff($room->members, [$id]))->orderBy('id')->pluck('id')->all();
            if ($members === []) {
                $room->delete();
            } else {
                $room->members = $members;
                if ($room->host_id === $id) $room->host_id = $members[0];
                $room->voice_members = array_diff_key($room->voice_members ?? [], [$id => true]);
                $room->task_lists = array_diff_key($room->task_lists ?? [], [$id => true]);
                $room->focus_tracking = array_diff_key($room->focus_tracking ?? [], [$id => true]);
                $room->save();
            }

            return response()->noContent();
        });
    }

    public function close(Request $request, string $invite)
    {
        return $this->withRoom($invite, function (FocusRoom $room) use ($request) {
            $this->requireMember($room, $request);
            abort_unless($room->host_id === $request->user()->id, 403);
            $room->delete();
            return response()->noContent();
        });
    }

    public function permissions(Request $request, string $invite)
    {
        $data = $request->validate([
            'voice_open' => 'sometimes|required|boolean', 'chat_open' => 'sometimes|required|boolean',
            'visibility' => 'sometimes|required|in:public,private', 'camera_policy' => 'sometimes|required|in:disabled,optional,required',
        ]);
        abort_if(isset($data['camera_policy']) && $data['camera_policy'] !== 'disabled', 422, 'Camera rooms will be available after the local media server is connected.');
        return $this->withRoom($invite, function (FocusRoom $room) use ($request, $data) {
            $this->requireMember($room, $request);
            abort_unless($room->host_id === $request->user()->id, 403);
            $room->fill($data);
            if (!$room->voice_open) {
                $room->voice_members = [];
                DB::table('focus_room_signals')->where('focus_room_id', $room->id)->delete();
            }
            $room->save();
            return $this->state($room);
        });
    }

    public function message(Request $request, string $invite)
    {
        $input = $request->validate(['text' => 'required|string|max:500']);
        return $this->withRoom($invite, function (FocusRoom $room) use ($request, $input) {
            $this->requireMember($room, $request);
            abort_unless($room->chat_open, 403, 'The host closed chat.');
            $user = $request->user();
            $room->messages = array_slice([...($room->messages ?? []), [
                'id' => (string) Str::uuid(), 'name' => $user->name, 'text' => $input['text'],
            ]], -80);
            $room->save();
            return $this->state($room);
        });
    }

    public function voice(Request $request, string $invite)
    {
        $input = $request->validate([
            'token' => 'required|uuid', 'after' => 'required|integer|min:0',
            'muted' => 'required|boolean', 'leave' => 'sometimes|boolean',
        ]);
        return $this->withRoom($invite, function (FocusRoom $room) use ($request, $input) {
            $this->requireMember($room, $request);
            abort_unless($room->voice_open, 403, 'The host closed voice.');
            $this->requireLegacyVoice($room);
            $id = $request->user()->id;
            $peers = $this->activeVoiceMembers($room);
            if (!empty($input['leave'])) {
                if (($peers[$id]['token'] ?? null) === $input['token']) unset($peers[$id]);
            } else {
                abort_if(isset($peers[$id]) && $peers[$id]['token'] !== $input['token'], 409, 'Voice is already open in another tab.');
                abort_if(!isset($peers[$id]) && count($peers) >= 6, 409, 'Voice is full.');
                $peers[$id] = ['token' => $input['token'], 'muted' => (bool) $input['muted'], 'seen' => now()->timestamp];
            }
            $room->voice_members = $peers;
            $room->save();
            $signals = DB::table('focus_room_signals')->where('focus_room_id', $room->id);
            (clone $signals)->where('created_at', '<', now()->subMinute())->delete();
            $inbox = $signals->where('recipient', $input['token'])->where('id', '>', $input['after'])
                ->orderBy('id')->limit(100)->get(['id', 'sender', 'payload'])
                ->map(fn ($signal) => [...(array) $signal, 'payload' => json_decode($signal->payload, true)]);
            return ['peers' => array_map(fn ($peer, $userId) => [...$peer, 'user_id' => (int) $userId], array_values($peers), array_keys($peers)), 'signals' => $inbox];
        });
    }

    public function signal(Request $request, string $invite)
    {
        $input = $request->validate(['token' => 'required|uuid', 'to' => 'required|uuid', 'payload' => 'required|string|max:24000|json']);
        return $this->withRoom($invite, function (FocusRoom $room) use ($request, $input) {
            $this->requireMember($room, $request);
            abort_unless($room->voice_open, 403);
            $this->requireLegacyVoice($room);
            $peers = $this->activeVoiceMembers($room);
            abort_unless(($peers[$request->user()->id]['token'] ?? null) === $input['token'], 403);
            abort_unless(in_array($input['to'], array_column($peers, 'token'), true), 404);
            DB::table('focus_room_signals')->insert([
                'focus_room_id' => $room->id, 'recipient' => $input['to'], 'sender' => $input['token'],
                'payload' => $input['payload'], 'created_at' => now(),
            ]);
            return response()->noContent();
        });
    }

    protected function requireMember(FocusRoom $room, Request $request): void
    {
        abort_unless(in_array($request->user()->id, $room->members, true), 404);
    }

    protected function activeVoiceMembers(FocusRoom $room): array
    {
        return array_filter($room->voice_members ?? [], fn ($member) => $member['seen'] > now()->timestamp - 18);
    }

    protected function requireLegacyVoice(FocusRoom $room): void {}

    protected function withRoom(string $invite, Closure $action)
    {
        return DB::transaction(function () use ($invite, $action) {
            $room = $this->availableRooms()->where(strlen($invite) === 6 ? 'join_code' : 'invite', $invite)->lockForUpdate()->firstOrFail();
            $result = $action($room);
            if ($room->exists && in_array(request()->user()->id, $room->members, true)) {
                $room->forceFill(['last_activity_at' => now()])->save();
            }
            return $result;
        });
    }

    protected function advance(FocusRoom $room, int $now): void
    {
        if ($room->ends_at === null || $room->ends_at > $now) {
            return;
        }

        $focused = $room->phase === 'focus';
        if ($focused) {
            $tracking = $room->focus_tracking ?? [];
            foreach (User::whereIn('id', array_keys($tracking))->get() as $member) {
                $entry = $tracking[$member->id];
                $tail = $entry['seen'] === null ? 0 : $room->ends_at - $entry['seen'];
                $seconds = min(7200, $entry['seconds'] + ($tail > 0 && $tail <= 8 ? $tail : 0));
                if ($seconds > 0) {
                    $key = Uuid::uuid5(Uuid::NAMESPACE_URL, "chunked:{$room->invite}:{$room->completed}:{$member->id}");
                    FocusHistory::record($member, $key->toString(), $seconds, $room->ends_at);
                }
            }
            $room->completed++;
        }
        $room->focus_tracking = [];
        $settings = $room->settings;
        $room->phase = $focused ? ($room->completed % $settings['interval'] === 0 ? 'long' : 'short') : 'focus';
        $room->remaining = $settings[$room->phase] * 60;
        $room->ends_at = $settings['autoStart'] && !($focused && $room->completed === $settings['goal'])
            ? $now + $room->remaining
            : null;
        $room->save();
    }

    protected function trackFocus(FocusRoom $room, int $userId, bool $following, int $now): void
    {
        if ($room->phase !== 'focus' || $room->ends_at === null) return;
        $tracking = $room->focus_tracking ?? [];
        $entry = $tracking[$userId] ?? ['seconds' => 0, 'seen' => null];
        $end = min($now, $room->ends_at);
        if ($entry['seen'] !== null) {
            $entry['seconds'] += min(8, max(0, $end - $entry['seen']));
        }
        $entry['seen'] = $following ? $end : null;
        $tracking[$userId] = $entry;
        $room->focus_tracking = $tracking;
        if ($room->isDirty('focus_tracking')) $room->save();
    }

    protected function state(FocusRoom $room): array
    {
        $viewer = request()->user()->id;
        $members = User::whereIn('id', $room->members)->orderBy('id')->get(['id', 'name', 'avatar_path']);
        $lists = $room->task_lists ?? [];
        return [
            'invite' => $room->invite,
            'host_id' => $room->host_id,
            'name' => $room->name,
            'visibility' => $room->visibility,
            'camera_policy' => $room->camera_policy,
            'expires_at' => $room->expires_at?->toIso8601String(),
            'member_limit' => $room->member_limit,
            'rollout_member_limit' => max(2, min(200, (int) config('focus_rooms.rollout_member_limit', 6))),
            'members' => $members,
            'my_tasks' => $lists[$viewer] ?? ['items' => [], 'shared' => false],
            'room_tasks' => $lists['room']['items'] ?? [],
            'shared_tasks' => $members->filter(fn ($member) => $member->id !== $viewer && ($lists[$member->id]['shared'] ?? false))
                ->map(fn ($member) => ['user_id' => $member->id, 'name' => $member->name, 'items' => $lists[$member->id]['items']])->values(),
            'settings' => $room->settings,
            'phase' => $room->phase,
            'remaining' => $room->remaining,
            'ends_at' => $room->ends_at,
            'server_time' => now()->timestamp,
            'completed' => $room->completed,
            'voice_open' => $room->voice_open,
            'chat_open' => $room->chat_open,
            'messages' => $room->messages ?? [],
        ];
    }
}
