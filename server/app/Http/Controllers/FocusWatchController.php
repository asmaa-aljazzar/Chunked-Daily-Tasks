<?php

namespace App\Http\Controllers;

use App\Services\FocusWatch;
use App\Services\PlanEntitlements;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FocusWatchController extends Controller
{
    public function show(Request $request): array
    {
        $state = json_decode(DB::table('focus_watch_preferences')->where('user_id', $request->user()->id)->value('state') ?? 'null', true);
        return ['state' => app(FocusWatch::class)->visible($state, $request->user()), 'entitlements' => app(PlanEntitlements::class)->forUser($request->user())['watch']];
    }
    public function update(Request $request, FocusWatch $watch): array
    {
        $state = $watch->validate($request->all(), $request->user());
        DB::table('focus_watch_preferences')->updateOrInsert(['user_id' => $request->user()->id], ['state' => json_encode($state), 'updated_at' => now(), 'created_at' => now()]);
        return ['state' => $state];
    }
}
