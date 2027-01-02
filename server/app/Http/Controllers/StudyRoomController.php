<?php

namespace App\Http\Controllers;

use App\Models\FocusRoom;
use App\Models\User;
use App\Services\FixedStudyRooms;
use App\Services\LiveKitTransport;
use App\Services\PlanEntitlements;
use App\Services\RoomMemberships;
use App\Support\FocusHistory;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Ramsey\Uuid\Uuid;

class StudyRoomController extends FocusRoomController
{
    public function shareDayTasks(Request $request, string $invite)
    {
        $input = $request->validate(['shared' => 'required|boolean', 'chunk_id' => 'present|nullable|integer', 'task_ids' => 'present|array|max:100', 'task_ids.*' => 'integer|distinct']);
        if ($input['chunk_id'] !== null) abort_unless(\App\Models\Chunk::whereKey($input['chunk_id'])->whereHas('dayStructure', fn ($query) => $query->where('user_id', $request->user()->id))->exists(), 422, 'Choose one of your chunks.');
        return $this->withRoom($invite, function ($room) use ($request, $input) {
            $this->requireMember($room, $request);
            $lists = $room->task_lists ?? [];
            $lists[$request->user()->id] = ['source' => 'day', 'items' => [], 'shared' => $input['shared'], 'chunk_id' => $input['chunk_id'], 'task_ids' => $input['task_ids'] ?? null];
            $room->task_lists = $lists;
            $room->save();
            return $this->state($room);
        });
    }
    public function watch(Request $request, string $invite, \App\Services\FocusWatch $watch)
    {
        return $this->withRoom($invite, function ($room) use ($request, $watch) {
            $this->requireMember($room, $request);
            abort_if($room->is_fixed, 403, 'Watch together is not available in this room.');
            $isHost = $room->host_id === $request->user()->id;
            $creator = User::find($room->creator_id) ?? User::findOrFail($room->host_id);
            $stored = $room->watch_state;
            $current = $stored ?? $watch->validate(['items' => [], 'enabled' => false], $creator, sharedRoom: true);
            $version = (int) ($current['queue_revision'] ?? 0);
            if ($request->has('guest_permission')) {
                abort_unless($isHost, 403, 'Only the owner can change guest video permissions.');
                abort_unless(count($request->all()) === 1, 422, 'Change the guest permission separately.');
                $input = $request->validate(['guest_permission' => 'required|boolean']);
                $room->watch_state = [...$current, 'allow_guest_videos' => (bool) $input['guest_permission'], 'queue_revision' => $version];
            } elseif ($request->has('append_items')) {
                abort_unless($isHost || ($current['allow_guest_videos'] ?? false) === true, 403, 'The owner has not allowed guests to add videos.');
                abort_unless(count($request->all()) === 1, 422, 'Guests may only append videos.');
                $input = $request->validate(['append_items' => 'required|array|list|min:1|max:50']);
                $incoming = $watch->validate(['items' => $input['append_items']], $creator, sharedRoom: true);
                $combined = [...($current['items'] ?? []), ...$incoming['items']];
                $checked = $watch->validate(['items' => $combined], $creator, sharedRoom: true);
                // Appending never changes the playing video, position, clock, or host settings.
                $room->watch_state = [...$current, 'items' => $checked['items'], 'queue_revision' => $version + 1];
            } else {
                abort_unless($isHost, 403, 'Only the owner can control Watch together.');
                $input = $request->validate(['queue_revision' => 'sometimes|integer|min:0']);
                abort_unless((int) ($input['queue_revision'] ?? 0) === $version, 409, 'The queue changed. Please try again.');
                $next = $watch->validate($request->all(), $creator, sharedRoom: true);
                $room->watch_state = [...$next, 'allow_guest_videos' => ($current['allow_guest_videos'] ?? false) === true,
                    'queue_revision' => $version];
            }
            $room->save();
            return $this->state($room);
        });
    }
    // A beta preview is presentation only, scoped to this active membership.
    // It never changes purchases, permanent settings, or other participants.
    public function profilePreview(Request $request, string $invite)
    {
        $user = $request->user();
        abort_unless(\App\Support\AppearanceTesting::enabled($user), 403);
        $data = $request->validate([
            'decoration' => 'present|nullable|array:motif,frame,primary_color,secondary_color,season|required_array_keys:motif,frame,primary_color,secondary_color',
            'decoration.motif' => ['required_with:decoration', \Illuminate\Validation\Rule::in(\App\Models\Decoration::MOTIFS)],
            'decoration.frame' => ['required_with:decoration', \Illuminate\Validation\Rule::in(\App\Models\Decoration::FRAMES)],
            'decoration.primary_color' => 'required_with:decoration|regex:/^#[0-9a-fA-F]{6}$/D',
            'decoration.secondary_color' => 'required_with:decoration|regex:/^#[0-9a-fA-F]{6}$/D',
            'decoration.season' => 'nullable|in:winter,spring,summer,autumn,birthday,newyear,custom',
            'motion' => 'required|in:off,subtle,full',
        ]);
        return $this->withRoom($invite, function ($room) use ($request, $data) {
            $this->requireMember($room, $request);
            $membership = $room->activeMemberships()->where('user_id', $request->user()->id)->firstOrFail();
            \Illuminate\Support\Facades\Cache::put('room-profile-preview:'.$room->id.':'.$membership->media_identity, [
                'decoration' => $data['decoration'],
                'motion' => $data['decoration'] === null ? 'off' : $data['motion'],
            ], now()->addSeconds(60));
            return response()->noContent();
        });
    }

    public function background(Request $request, string $invite)
    {
        $input = $request->validate([
            'preset' => 'nullable|in:theme,rainy-window,rainy-motion,autumn-cabin',
            'type' => 'required_without:preset|in:image,video,youtube',
            'url' => 'required_without:preset|url:https|max:2048', 'label' => 'sometimes|string|max:100',
        ]);
        return $this->withRoom($invite, function ($room) use ($request, $input) {
            $this->backgroundOwner($room, $request);
            if (!empty($input['preset'])) $background = ['preset' => $input['preset']];
            else {
                $parts = parse_url($input['url']);
                abort_if(isset($parts['user']) || isset($parts['pass']), 422, 'Use a public HTTPS media link without credentials.');
                if ($input['type'] === 'youtube') abort_unless(preg_match('~^https://www\.youtube-nocookie\.com/embed/[\w-]{11}$~', $input['url']), 422, 'Use a valid YouTube video link.');
                $background = ['type' => $input['type'], 'url' => $input['url'], 'label' => $input['label'] ?? 'Room background'];
            }
            $this->replaceBackground($room, $background);
            return $this->state($room);
        });
    }

    public function uploadBackground(Request $request, string $invite)
    {
        return $this->withRoom($invite, function ($room) use ($request) {
            $this->backgroundOwner($room, $request);
            abort_unless($request->user()->hasPremiumFeatureAccess(), 403, 'Uploading room background files requires a paid subscription.');
            $input = $request->validate(['file' => 'required|file|mimetypes:image/jpeg,image/png,image/webp,video/mp4,video/webm|max:102400']);
            $file = $input['file'];
            $image = str_starts_with($file->getMimeType(), 'image/');
            if ($image) $request->validate(['file' => 'image|max:5120|dimensions:max_width=4096,max_height=4096']);
            $asset = (string) Str::uuid();
            $extension = $image ? 'png' : ($file->getMimeType() === 'video/webm' ? 'webm' : 'mp4');
            $path = "room-backgrounds/{$room->id}/{$asset}.{$extension}";
            if ($image) {
                abort_unless(function_exists('imagecreatefromstring'), 503, 'Image processing is unavailable. Restart Chunked with the local PHP image extension enabled.');
                $source = imagecreatefromstring(file_get_contents($file->getRealPath()));
                abort_unless($source, 422, 'Choose a readable image.');
                ob_start(); imagepng($source); $bytes = ob_get_clean(); imagedestroy($source);
                abort_unless(\App\Support\PrivateUploadStorage::disk()->put($path, $bytes), 503, 'Could not save the background.');
            } else abort_unless(\App\Support\PrivateUploadStorage::disk()->putFileAs("room-backgrounds/{$room->id}", $file, "{$asset}.{$extension}"), 503, 'Could not save the background.');
            try { $this->replaceBackground($room, ['type' => $image ? 'image' : 'video', 'asset' => $asset, 'extension' => $extension, 'label' => 'Room background']); }
            catch (\Throwable $error) { \App\Support\PrivateUploadStorage::disk()->delete($path); throw $error; }
            return $this->state($room);
        });
    }

    public function backgroundFile(Request $request, string $invite, string $asset)
    {
        return $this->withRoom($invite, function ($room) use ($request, $asset) {
            $this->requireMember($room, $request);
            abort_unless(($room->background['asset'] ?? null) === $asset, 404);
            $extension = $room->background['extension'];
            $path = "room-backgrounds/{$room->id}/{$asset}.{$extension}";
            abort_unless(\App\Support\PrivateUploadStorage::disk()->exists($path), 404);
            return \App\Support\PrivateUploadStorage::response($path, ['Content-Type' => match ($extension) { 'png' => 'image/png', 'mp4' => 'video/mp4', default => 'video/webm' }, 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff'])->setPrivate();
        });
    }

    private function backgroundOwner(FocusRoom $room, Request $request): void
    {
        $this->requireMember($room, $request);
        abort_unless(!$room->is_fixed && $room->host_id === $request->user()->id, 403, 'Only the room owner can choose its background.');
    }

    private function replaceBackground(FocusRoom $room, array $background): void
    {
        $old = $room->background;
        $room->background = $background;
        $room->save();
        if (!empty($old['asset'])) DB::afterCommit(fn () => \App\Support\PrivateUploadStorage::disk()->delete("room-backgrounds/{$room->id}/{$old['asset']}.{$old['extension']}"));
    }
    public function capabilities(Request $request, PlanEntitlements $entitlements): array
    {
        $result = parent::capabilities($request, $entitlements);
        $result['available_plans'] = \App\Models\Plan::where('is_active', true)->orderBy('price')->limit(20)->get()->map(fn ($plan) => [
            'name' => $plan->name, 'price' => $plan->price, 'currency' => $plan->currency, 'billing_interval' => $plan->billing_interval,
            'room_creation' => (bool) data_get($plan->features, 'rooms.create', (float) $plan->price > 0),
            'max_members' => min((int) config('focus_rooms.rollout_member_limit', 6), app(PlanEntitlements::class)->forPlan($plan)['rooms']['max_participants']),
        ]);
        $media = app(LiveKitTransport::class)->ready();
        return [...$result, 'image_uploads_enabled' => function_exists('imagecreatefromstring'), 'camera_policies' => $media ? ['disabled', 'optional', 'required'] : ['disabled'],
            'media' => ['enabled' => $media, 'paused' => (bool) config('focus_rooms.media.paused'), 'sdk_url' => '/vendor/study-media/index.js']];
    }

    public function store(Request $request)
    {
        $entitlements = app(PlanEntitlements::class);
        abort_unless($entitlements->forUser($request->user())['rooms']['create'], 403, 'Your plan does not include room creation. You can still join rooms.');
        $input = $request->validate([...$this->timerRules(), ...$this->roomRules()]);
        $limit = $entitlements->roomLimit($request->user());
        abort_if(($input['member_limit'] ?? $limit) > $limit, 422, "Your current room limit is $limit participants.");
        abort_if(($input['camera_policy'] ?? 'disabled') !== 'disabled' && !app(LiveKitTransport::class)->ready(), 422, 'Connect the local media server and policy worker before creating camera rooms.');
        return DB::transaction(function () use ($request, $input, $limit) {
            $user = $request->user();
            $settings = array_intersect_key($input, $this->timerRules());
            $room = FocusRoom::create([
                'host_id' => $user->id, 'creator_id' => $user->id, 'invite' => Str::random(40),
                'members' => [$user->id], 'name' => $input['name'] ?? 'Study room',
                'member_limit' => $input['member_limit'] ?? $limit, 'visibility' => $input['visibility'] ?? 'private',
                'camera_policy' => $input['camera_policy'] ?? 'disabled', 'voice_open' => !config('focus_rooms.media.paused'), 'last_activity_at' => now(),
                'expires_at' => now()->addHours(config('focus_rooms.lifetime_hours', 12)),
                'settings' => $settings, 'phase' => 'focus', 'remaining' => $settings['focus'] * 60, 'completed' => 0,
            ]);
            $room->background = ['preset' => 'rainy-window'];
            $room->save();
            if ($room->camera_policy === 'required') $room->activeMemberships()->update(['camera_deadline' => now()->addSeconds(60)]);
            return response()->json($this->state($room), 201);
        });
    }

    public function publicRooms(): array
    {
        app(FixedStudyRooms::class)->ensure();
        $query = $this->availableRooms()->where('visibility', 'public')
            ->where(fn ($q) => $q->where('is_fixed', true)->orWhere('last_activity_at', '>=', now()->subMinutes(5)))
            ->withCount(['activeMemberships as present_count' => fn ($q) => $q->where('last_seen_at', '>=', now()->subSeconds(config('focus_rooms.reconnect_seconds', 90)))]);
        $available = $query->get()->filter(fn ($room) => $room->present_count < $room->member_limit);
        $fixed = $available->where('is_fixed', true)->sortBy('fixed_key')->values();
        $others = $available->where('is_fixed', false)->shuffle()->take(max(0, 10 - $fixed->count()));
        return ['rooms' => $fixed->concat($others)->map(fn ($room) => $this->summary($room))->values()];
    }

    protected function summary(FocusRoom $room): array
    {
        $active = $room->activeMemberships()->where('last_seen_at', '>=', now()->subSeconds(config('focus_rooms.reconnect_seconds', 90)));
        return [
            'invite' => $room->invite, 'name' => $room->name, 'member_count' => (clone $active)->count(),
            'member_limit' => $room->member_limit, 'already_joined' => (clone $active)->where('user_id', request()->user()->id)->exists(),
            'visibility' => $room->visibility, 'camera_policy' => config('focus_rooms.media.paused') ? 'disabled' : $room->camera_policy, 'is_fixed' => $room->is_fixed,
            'join_code' => $room->join_code, 'owner_name' => $room->is_fixed ? 'Chunked default room' : $room->host?->name,
            'voice_open' => !config('focus_rooms.media.paused') && (bool) $room->voice_open,
            'expires_at' => $room->expires_at?->toIso8601String(), 'media_enabled' => app(LiveKitTransport::class)->ready(),
        ];
    }

    public function join(Request $request, string $invite)
    {
        return $this->withRoom($invite, function ($room) use ($request) {
            abort_if(!config('focus_rooms.media.paused') && $room->camera_policy !== 'disabled' && !app(LiveKitTransport::class)->ready(), 503, 'Camera rooms are temporarily unavailable.');
            app(RoomMemberships::class)->admit($room, $request->user());
            return $this->state($room);
        });
    }

    public function show(Request $request, string $invite)
    {
        return $this->withRoom($invite, function ($room) use ($request) {
            $this->requireMember($room, $request);
            $this->trackFocus($room, $request->user()->id, $request->boolean('following'), now()->timestamp);
            $this->advance($room, now()->timestamp);
            return $this->state($room);
        });
    }

    protected function requireMember(FocusRoom $room, Request $request): void
    {
        app(RoomMemberships::class)->touch($room, $request->user());
    }

    protected function requireLegacyVoice(FocusRoom $room): void
    {
        abort_if(config('focus_rooms.media.paused'), 403, 'Cameras and microphones are temporarily paused.');
        abort_if($room->camera_policy !== 'disabled' || app(LiveKitTransport::class)->ready(), 409, 'This room uses the authorized media connection, not legacy voice.');
    }

    protected function withRoom(string $invite, Closure $action)
    {
        return DB::transaction(function () use ($invite, $action) {
            $key = strlen($invite) === 6 ? 'join_code' : 'invite';
            $room = $this->availableRooms()->where($key, $invite)->lockForUpdate()->firstOrFail();
            abort_unless(hash_equals((string) $room->{$key}, $invite), 404);
            app(RoomMemberships::class)->reconcile($room);
            $result = $action($room);
            if ($room->exists && $room->activeMemberships()->where('user_id', request()->user()->id)->exists()) $room->update(['last_activity_at' => now()]);
            return $result;
        });
    }

    public function leave(Request $request, string $invite)
    {
        $input = $request->validate(['transfer_to' => 'sometimes|nullable|integer']);
        return $this->withRoom($invite, function ($room) use ($request, $input) {
            $identity = $room->activeMemberships()->where('user_id', $request->user()->id)->value('media_identity');
            app(RoomMemberships::class)->leave($room, $request->user(), $input['transfer_to'] ?? null);
            $lists = $room->task_lists ?? [];
            unset($lists[$request->user()->id]);
            $room->task_lists = $lists;
            if (!$room->is_fixed && count($room->members) === 0) {
                $name = app(LiveKitTransport::class)->name($room);
                $room->delete();
                $this->laterMedia(fn ($media) => $media->delete($name));
            } else {
                $room->save();
                if ($identity) $this->laterMedia(fn ($media) => $media->remove($room, $identity));
            }
            return response()->noContent();
        });
    }

    public function removeMember(Request $request, string $invite, int $member)
    {
        return $this->withRoom($invite, function ($room) use ($request, $member) {
            $this->requireMember($room, $request);
            abort_unless(!$room->is_fixed && (int) $room->host_id === (int) $request->user()->id, 403);
            $identity = app(RoomMemberships::class)->remove($room, $member);
            $lists = $room->task_lists ?? [];
            unset($lists[$member]);
            $room->task_lists = $lists;
            // Preserve already-earned focus time, but stop tracking the removed participant.
            if (isset($room->focus_tracking[$member])) $this->trackFocus($room, $member, false, now()->timestamp);
            $room->save();
            $this->laterMedia(fn ($media) => $media->remove($room, $identity));
            return $this->state($room);
        });
    }

    public function close(Request $request, string $invite)
    {
        return $this->withRoom($invite, function ($room) use ($request) {
            $this->requireMember($room, $request);
            abort_unless(!$room->is_fixed && $room->host_id === $request->user()->id, 403);
            $name = app(LiveKitTransport::class)->name($room);
            $room->delete();
            $this->laterMedia(fn ($media) => $media->delete($name));
            return response()->noContent();
        });
    }

    private function laterMedia(Closure $operation): void
    {
        DB::afterCommit(function () use ($operation) {
            $media = app(LiveKitTransport::class);
            if (!$media->configured()) return;
            try { $operation($media); } catch (\Throwable) { /* The media watchdog reconciles failed operations. */ }
        });
    }

    protected function capacityChanged(FocusRoom $room): void
    {
        $oldName = app(LiveKitTransport::class)->name($room);
        $room->media_room = (string) Str::uuid();
        $room->policy_revision++;
        $room->save();
        $room->activeMemberships()->update([
            'camera_published' => false, 'microphone_published' => false, 'media_connected' => false,
            'media_session' => null, 'media_token_issued_at' => null,
            'camera_deadline' => $room->camera_policy === 'required' ? now()->addSeconds(config('focus_rooms.camera_grace_seconds', 60)) : null,
        ]);
        $this->laterMedia(fn ($media) => $media->delete($oldName));
    }

    public function permissions(Request $request, string $invite)
    {
        $input = $request->validate([
            'voice_open' => 'sometimes|required|boolean', 'chat_open' => 'sometimes|required|boolean',
            'visibility' => 'sometimes|required|in:public,private', 'camera_policy' => 'sometimes|required|in:disabled,optional,required',
            'confirm_camera_required' => 'sometimes|boolean',
        ]);
        return $this->withRoom($invite, function ($room) use ($request, $input) {
            $this->requireMember($room, $request);
            abort_unless(!$room->is_fixed && $room->host_id === $request->user()->id, 403);
            if (config('focus_rooms.media.paused')) {
                abort_if(($input['camera_policy'] ?? 'disabled') !== 'disabled' || ($input['voice_open'] ?? false), 422, 'Cameras and microphones are temporarily paused.');
                $room->fill(array_intersect_key($input, array_flip(['chat_open', 'visibility'])))->save();
                return $this->state($room);
            }
            $policy = $input['camera_policy'] ?? $room->camera_policy;
            abort_if($policy !== 'disabled' && !app(LiveKitTransport::class)->ready(), 422, 'The local media server and policy worker are not ready.');
            abort_if($policy === 'required' && $room->camera_policy !== 'required' && empty($input['confirm_camera_required']), 422, 'Confirm that participants will have 60 seconds to enable their camera or leave.');
            $rotate = $policy !== $room->camera_policy || (isset($input['voice_open']) && $input['voice_open'] !== $room->voice_open);
            $oldName = app(LiveKitTransport::class)->name($room);
            unset($input['confirm_camera_required']);
            $room->fill($input);
            if ($rotate) {
                $room->media_room = (string) Str::uuid();
                $room->policy_revision++;
                $room->activeMemberships()->update([
                    'camera_published' => false, 'microphone_published' => false, 'media_connected' => false, 'media_session' => null,
                    'camera_deadline' => $policy === 'required' ? now()->addSeconds(config('focus_rooms.camera_grace_seconds', 60)) : null,
                ]);
                $this->laterMedia(fn ($media) => $media->delete($oldName));
            }
            if (!$room->voice_open) { $room->voice_members = []; DB::table('focus_room_signals')->where('focus_room_id', $room->id)->delete(); }
            $room->save();
            return $this->state($room);
        });
    }

    public function message(Request $request, string $invite)
    {
        $input = $request->validate(['text' => 'required|string|max:500']);
        return $this->withRoom($invite, function ($room) use ($request, $input) {
            $this->requireMember($room, $request);
            abort_unless($room->chat_open, 403, 'The host closed chat.');
            $room->chatMessages()->create(['id' => (string) Str::uuid(), 'user_id' => $request->user()->id, 'name' => $request->user()->name, 'text' => $input['text'], 'created_at' => now()]);
            $old = $room->chatMessages()->latest('created_at')->latest('id')->skip(200)->take(1000)->pluck('id');
            if ($old->isNotEmpty()) $room->chatMessages()->whereIn('id', $old)->delete();
            return $this->state($room);
        });
    }

    protected function advance(FocusRoom $room, int $now): void
    {
        $iterations = 0;
        while ($room->ends_at !== null && $room->ends_at <= $now && $iterations++ < 1000) {
            $endedAt = $room->ends_at;
            $focused = $room->phase === 'focus';
            if ($focused) {
                foreach ($room->focus_tracking ?? [] as $userId => $entry) {
                    $user = User::find($userId);
                    $tail = $entry['seen'] === null ? 0 : $endedAt - $entry['seen'];
                    $seconds = min(7200, $entry['seconds'] + ($tail > 0 && $tail <= 8 ? $tail : 0));
                    if ($user && $seconds > 0) FocusHistory::record($user, Uuid::uuid5(Uuid::NAMESPACE_URL, "chunked:{$room->invite}:{$room->completed}:{$userId}")->toString(), $seconds, $endedAt);
                }
                $room->completed++;
            }
            $room->focus_tracking = [];
            $settings = $room->settings;
            $room->phase = $focused ? ($room->completed % $settings['interval'] === 0 ? 'long' : 'short') : 'focus';
            $room->remaining = $settings[$room->phase] * 60;
            $room->ends_at = $settings['autoStart'] && ($room->is_fixed || !($focused && $room->completed >= $settings['goal'])) ? $endedAt + $room->remaining : null;
        }
        if ($iterations >= 1000 && $room->ends_at !== null && $room->ends_at <= $now) $room->ends_at = $now + $room->remaining;
        if ($room->isDirty()) $room->save();
    }

    protected function state(FocusRoom $room): array
    {
        $result = parent::state($room);
        if (config('focus_rooms.media.paused')) {
            $result['camera_policy'] = 'disabled';
            $result['voice_open'] = false;
        }
        $creator = User::find($room->creator_id ?? $room->host_id);
        $result['watch_entitlements'] = $creator ? app(PlanEntitlements::class)->roomWatch($creator) : ['playlists' => false, 'max_videos' => 1];
        $result['max_room_members'] = $room->member_limit;
        if ($room->host_id === request()->user()->id) {
            $creator = User::find($room->creator_id ?? $room->host_id);
            if ($creator) $result['max_room_members'] = max($room->member_limit, app(PlanEntitlements::class)->roomLimit($creator));
        }
        $memberships = $room->activeMemberships()->get()->keyBy('user_id');
        $memberSettings = \App\Models\UserSetting::whereIn('user_id', $result['members']->pluck('id'))->get()->keyBy('user_id');
        // Eligibility fields are for internal resolution only; never include them in room member payloads.
        $memberUsers = User::whereIn('id', $result['members']->pluck('id'))->get(['id','role','email_verified_at'])->keyBy('id');
        $decorations = \App\Models\Decoration::whereIn('id', $memberSettings->pluck('decoration_id')->filter())
            ->orWhere(fn ($query) => $query->whereNull('user_id')->where('is_active', true)->where(fn ($season) => $season->whereNotNull('season')))
            ->get()->keyBy('id');
        $specialThemeIds = \App\Models\Theme::whereNotNull('special_key')->pluck('id')->all();
        $result['members'] = $result['members']->map(function ($user) use ($room, $memberships, $memberSettings, $memberUsers, $decorations, $specialThemeIds) {
            $member = $memberships[$user->id];
            $settings = $memberSettings[$user->id] ?? null;
            $dayUser = clone ($memberUsers[$user->id] ?? $user);
            $dayUser->setRelation('settings', $settings);
            $today = \App\Support\ActivityDays::today($dayUser);
            $birthdayMode = \App\Models\Decoration::birthdayToday($settings, $today);
            $owned=\App\Models\Decoration::ownedKeys($user);
            $premium=$user->role==='admin'||$user->hasPremiumFeatureAccess();
            $allowed=$decorations->filter(fn($item)=>$item->cosmeticAccess($user,$owned,$premium)['unlocked']);
            // Match profile consent and selection rules, not the viewer's theme.
            $selected = $settings?->decoration_id ? $allowed->get($settings->decoration_id) : null;
            if ($selected && !$selected->visibleFor($dayUser,$today,$birthdayMode,$owned)) $selected = null;
            $birthday = \App\Models\Decoration::birthdayCollection($allowed,$birthdayMode);
            $birthdayKey = $birthday?->eventKey($today);
            $legacyBirthday = $birthdayKey && array_key_exists($birthdayKey,$settings?->event_appearance_choices??[]) ? null : $birthday;
            $eventDecoration = \App\Support\EventAppearance::selected($dayUser,$settings,'decoration',$today);
            $profileEnabled = $eventDecoration
                ? (bool)($settings?->event_appearance_choices[$eventDecoration->eventKey($today)]['profile_enabled'] ?? true)
                : ($settings?->decoration_profile_enabled ?? true);
            $chosen = $profileEnabled ? ($eventDecoration ?? $legacyBirthday ?? (($settings?->decoration_mode ?? 'auto') === 'off' ? null : $selected)) : null;
            $frameMotion = $profileEnabled && $settings?->decoration_frame_animated && \App\Models\Decoration::canAnimateFrame($dayUser)
                ? (in_array($settings->decoration_motion,['subtle','full'],true) ? $settings->decoration_motion : 'subtle') : 'off';
            $specialProfile = null;
            if ($profileEnabled && !$eventDecoration && ($settings?->special_decoration_enabled ?? true) && $settings
                && array_intersect([$settings->special_decoration_theme_id,$settings->theme_id,$settings->theme_fallback_id],$specialThemeIds)) {
                $activeTheme = \App\Models\Theme::effectiveFor($dayUser,$settings);
                $special = $settings->special_decoration_theme_id
                    ? \App\Models\Theme::query()->selectable($dayUser)->find($settings->special_decoration_theme_id,\App\Models\Theme::PUBLIC_FIELDS)
                    : $activeTheme;
                if ($special && $special->special_key) {
                    $hour = now($today->timezone)->hour;
                    $phase = match (true) { $hour>=21 || $hour<5 => 'night', $hour>=19 => 'twilight', $hour>=16 => 'sunset', $hour>=11 => 'afternoon', $hour>=7 => 'morning', default => 'dawn' };
                    $daytimeMode = $activeTheme?->special_key==='daytime' ? ($settings->daytime_mode ?? 'auto') : 'auto';
                    $mode = $activeTheme?->special_key==='daytime'
                        ? (in_array($daytimeMode,['light','dark'],true) ? $daytimeMode : (in_array($phase,['twilight','night'],true)?'dark':'light'))
                        : ($settings->theme_mode ?? 'light');
                    $specialProfile = ['theme'=>$special->only(['id','name','special_key','light_colors','dark_colors']),'phase'=>$phase,'mode'=>$mode,'daytime_mode'=>$daytimeMode];
                }
            }
            $preview = null;
            if ($settings?->beta_testing_enabled && \App\Support\AppearanceTesting::available($dayUser)) {
                $preview = \Illuminate\Support\Facades\Cache::get('room-profile-preview:'.$room->id.':'.$member->media_identity);
            }
            $profileDecoration = $preview !== null ? $preview['decoration'] : $chosen?->only(['frame', 'motif', 'primary_color', 'secondary_color','season']);
            if ($preview !== null) {
                $specialProfile = null;
                $frameMotion = $preview['motion'];
            }
            return [...$user->toArray(), 'media_identity' => $member->media_identity, 'media_connected' => !config('focus_rooms.media.paused') && $member->media_connected,
                'camera_published' => !config('focus_rooms.media.paused') && $member->camera_published, 'microphone_published' => !config('focus_rooms.media.paused') && $member->microphone_published,
                'camera_deadline' => config('focus_rooms.media.paused') ? null : $member->camera_deadline?->toIso8601String(), 'joined_at' => $member->joined_at->toIso8601String(),
                'decoration' => $profileDecoration, 'profile_special'=>$specialProfile, 'profile_frame_motion'=>$frameMotion];
        });
        $result['messages'] = $room->chatMessages()->latest('created_at')->latest('id')->limit(80)->get(['id', 'name', 'text', 'created_at'])->reverse()->values();
        $background = $room->background;
        if (!empty($background['asset'])) $background['url'] = "/api/focus-rooms/{$room->invite}/background-file/{$background['asset']}";
        $result['shared_tasks'] = collect($result['shared_tasks'])->map(function ($list) use ($room) {
            $config = ($room->task_lists ?? [])[$list['user_id']] ?? [];
            if (($config['source'] ?? null) !== 'day') return $list;
            $owner = User::find($list['user_id']);
            if (!$owner) return [...$list, 'items' => []];
            $query = $owner->tasks()->whereDate('planned_date', \App\Support\ActivityDays::today($owner)->toDateString());
            $query->where('chunk_id', $config['chunk_id']);
            if (is_array($config['task_ids'] ?? null)) $query->whereIn('id', $config['task_ids']);
            return [...$list, 'source' => 'day', 'items' => $query->orderBy('sort_order')->limit(100)->get()->map(fn ($task) => ['id' => (string) $task->id, 'title' => $task->title, 'done' => $task->completed_at !== null])->all()];
        })->values();
        return [...$result, 'background' => $background, 'is_fixed' => $room->is_fixed, 'policy_revision' => $room->policy_revision,
            'join_code' => $room->join_code, 'share_origin' => config('app.frontend_url'), 'watch_state' => $creator ? app(\App\Services\FocusWatch::class)->visible($room->watch_state, $creator, sharedRoom: true) : null,
            'media' => ['enabled' => app(LiveKitTransport::class)->ready(), 'paused' => (bool) config('focus_rooms.media.paused'), 'epoch' => $room->media_room]];
    }
}
