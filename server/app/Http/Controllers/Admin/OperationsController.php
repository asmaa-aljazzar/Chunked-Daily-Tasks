<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\FocusRoom;
use App\Models\User;
use App\Services\AiUsageService;
use App\Services\LiveKitTransport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class OperationsController extends Controller
{
    public function rooms(Request $request)
    {
        $input = $request->validate(['search' => 'nullable|string|max:100', 'visibility' => 'nullable|in:public,private', 'kind' => 'nullable|in:fixed,hosted']);
        $query = FocusRoom::query()->select(['id', 'name', 'host_id', 'is_fixed', 'visibility', 'camera_policy', 'member_limit', 'expires_at', 'last_activity_at', 'created_at'])
            ->with('host:id,name')->withCount(['activeMemberships as participant_count' => fn ($q) => $q->where('last_seen_at', '>=', now()->subSeconds(config('focus_rooms.reconnect_seconds', 90)))]);
        if ($search = trim($input['search'] ?? '')) $query->where('name', 'like', '%'.$search.'%');
        if (isset($input['visibility'])) $query->where('visibility', $input['visibility']);
        if (isset($input['kind'])) $query->where('is_fixed', $input['kind'] === 'fixed');
        return $query->latest('id')->paginate(15);
    }

    public function closeRoom(FocusRoom $room, Request $request)
    {
        $request->validate(['confirm' => 'required|accepted']);
        $mediaName = DB::transaction(function () use ($room, $request) {
            $locked = FocusRoom::lockForUpdate()->findOrFail($room->id);
            abort_if($locked->is_fixed, 422, 'Fixed public rooms cannot be closed.');
            $name = app(LiveKitTransport::class)->name($locked);
            $id = $locked->id;
            $locked->delete();
            Log::notice('Administrator closed a study room', ['room_id' => $id, 'admin_id' => $request->user()->id]);
            return $name;
        });
        $media = app(LiveKitTransport::class);
        if ($media->configured()) {
            try { $media->delete($mediaName); }
            catch (\Throwable) { Log::warning('Media cleanup pending after room closure'); }
        }
        return response()->noContent();
    }

    public function user(User $user)
    {
        $user->loadCount(['tasks', 'goals', 'habits', 'focusSessions']);
        return [
            'id' => $user->id, 'name' => $user->name, 'email' => $user->email,
            'email_verified_at' => $user->email_verified_at, 'role' => $user->role, 'created_at' => $user->created_at,
            'counts' => ['tasks' => $user->tasks_count, 'goals' => $user->goals_count, 'habits' => $user->habits_count, 'focus_sessions' => $user->focus_sessions_count],
            'ai_usage' => app(AiUsageService::class)->status($user),
            'subscriptions' => $user->subscriptions()->with('plan:id,name,price,currency,is_active')->latest('id')->limit(10)->get(['id', 'user_id', 'plan_id', 'status', 'starts_at', 'ends_at']),
        ];
    }

    public function system()
    {
        $mailer = config('mail.default');
        return [
            'mail' => ['driver' => $mailer, 'delivery_configured' => !in_array($mailer, ['log', 'array', null], true)],
            'queue' => ['driver' => config('queue.default')],
            'media' => ['configured' => app(LiveKitTransport::class)->configured(), 'watchdog_recent' => app(LiveKitTransport::class)->ready(), 'participant_limit' => config('focus_rooms.rollout_member_limit', 6)],
            'ai' => ['configured' => (bool) config('services.gemini.key'), 'default_daily_limit' => config('services.gemini.daily_limit', 5)],
            'billing' => ['configured' => (bool) config('services.stripe.secret') && (bool) config('services.stripe.webhook_secret')],
        ];
    }
}
