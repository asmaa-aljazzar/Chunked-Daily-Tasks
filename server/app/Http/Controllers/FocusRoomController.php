<?php

namespace App\Http\Controllers;

use App\Models\FocusRoom;
use App\Models\User;
use App\Support\FocusHistory;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Ramsey\Uuid\Uuid;

class FocusRoomController extends Controller
{
    public function store(Request $request)
    {
        $input = $request->validate([
            ...$this->timerRules(),
            ...$this->roomRules(),
        ]);
        $settings = array_intersect_key($input, $this->timerRules());
        $host = $request->user()->id;
        $room = FocusRoom::create([
            'host_id' => $host, 'invite' => Str::random(40), 'members' => [$host],
            'name' => $input['name'] ?? 'Study room', 'member_limit' => $input['member_limit'] ?? 10,
            'settings' => $settings, 'phase' => 'focus', 'remaining' => $settings['focus'] * 60, 'completed' => 0,
        ]);

        return response()->json($this->state($room->refresh()), 201);
    }

    private function timerRules(): array
    {
        return [
            'focus' => 'required|integer|min:1|max:120',
            'short' => 'required|integer|min:1|max:60',
            'long' => 'required|integer|min:1|max:120',
            'interval' => 'required|integer|min:1|max:12',
            'goal' => 'required|integer|min:1|max:20',
            'autoStart' => 'required|boolean',
        ];
    }

    private function roomRules(): array
    {
        return ['name' => 'sometimes|required|string|max:70', 'member_limit' => 'sometimes|required|integer|min:2|max:10'];
    }

    public function updateTimerSettings(Request $request, string $invite)
    {
        $input = $request->validate([...$this->timerRules(), ...$this->roomRules()]);
        return $this->withRoom($invite, function (FocusRoom $room) use ($request, $input) {
            $this->requireMember($room, $request);
            abort_unless($room->host_id === $request->user()->id, 403);
            $this->advance($room, now()->timestamp);
            if (isset($input['member_limit'])) {
                abort_if(count($room->members) > $input['member_limit'], 422, 'The limit can’t be lower than the current member count.');
            }
            $settings = array_intersect_key($input, $this->timerRules());
            if ($room->ends_at === null && $room->remaining === $room->settings[$room->phase] * 60) {
                $room->remaining = $settings[$room->phase] * 60;
            }
            $room->settings = $settings;
            $room->fill(array_intersect_key($input, $this->roomRules()))->save();
            return $this->state($room);
        });
    }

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
        $data = $request->validate(['voice_open' => 'sometimes|required|boolean', 'chat_open' => 'sometimes|required|boolean']);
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
            return ['peers' => array_values($peers), 'signals' => $inbox];
        });
    }

    public function signal(Request $request, string $invite)
    {
        $input = $request->validate(['token' => 'required|uuid', 'to' => 'required|uuid', 'payload' => 'required|string|max:24000|json']);
        return $this->withRoom($invite, function (FocusRoom $room) use ($request, $input) {
            $this->requireMember($room, $request);
            abort_unless($room->voice_open, 403);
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

    private function requireMember(FocusRoom $room, Request $request): void
    {
        abort_unless(in_array($request->user()->id, $room->members, true), 404);
    }

    private function activeVoiceMembers(FocusRoom $room): array
    {
        return array_filter($room->voice_members ?? [], fn ($member) => $member['seen'] > now()->timestamp - 18);
    }

    private function withRoom(string $invite, Closure $action)
    {
        return DB::transaction(fn () => $action(FocusRoom::where('invite', $invite)->lockForUpdate()->firstOrFail()));
    }

    private function advance(FocusRoom $room, int $now): void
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

    private function trackFocus(FocusRoom $room, int $userId, bool $following, int $now): void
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

    private function state(FocusRoom $room): array
    {
        $viewer = request()->user()->id;
        $members = User::whereIn('id', $room->members)->orderBy('id')->get(['id', 'name']);
        $lists = $room->task_lists ?? [];
        return [
            'invite' => $room->invite,
            'host_id' => $room->host_id,
            'name' => $room->name,
            'member_limit' => $room->member_limit,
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
