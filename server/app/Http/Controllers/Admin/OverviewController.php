<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class OverviewController extends Controller
{
    public function index()
    {
        $recentUsers = User::query()
            ->latest('created_at')
            ->orderByDesc('id')
            ->limit(5)
            ->get(['id', 'name', 'email', 'role', 'created_at']);

        $activeUsers = DB::table('sessions')
            ->whereNotNull('user_id')
            ->where('last_activity', '>=', now()->subDay()->timestamp)
            ->distinct()
            ->count('user_id');

        $start = now()->startOfDay()->subDays(6);
        $end = $start->copy()->addDays(7);

        $countsByDay = User::query()
            ->where('created_at', '>=', $start)
            ->where('created_at', '<', $end)
            ->selectRaw('DATE(created_at) as day, COUNT(*) as total')
            ->groupByRaw('DATE(created_at)')
            ->pluck('total', 'day');

        $registrationsByDay = [];

        for ($offset = 0; $offset < 7; $offset++) {
            $date = $start->copy()->addDays($offset)->toDateString();

            $registrationsByDay[] = [
                'date' => $date,
                'count' => (int) ($countsByDay[$date] ?? 0),
            ];
        }
        return response()->json([
            'total_users' => User::count(),
            'unverified_users' => User::whereNull('email_verified_at')->count(),
            'open_rooms' => \App\Models\FocusRoom::where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->count(),
            'paid_subscribers' => User::whereHas('subscriptions', fn ($q) => $q->where('status', 'active')->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', now()))->whereHas('plan', fn ($q) => $q->where('is_active', true)->where('price', '>', 0)))->count(),
            'new_registrations' => User::where('created_at', '>=', now()->subDays(7))->count(),
            'recent_users' => $recentUsers,
            'active_users' => $activeUsers,
            'registrations_by_day' => $registrationsByDay,
        ]);
    }
}
