<?php

namespace App\Http\Controllers;

use App\Services\PersonalInsightsService;
use Illuminate\Http\Request;

class InsightsController extends Controller
{
    public function __invoke(Request $request, PersonalInsightsService $insights)
    {
        abort_unless($request->user()->hasPremiumFeatureAccess(), 403, 'Personal insights require Premium.');
        $data = $request->validate(['days' => 'sometimes|integer|in:7,30,90']);
        return response()->json($insights->forUser($request->user(), (int) ($data['days'] ?? 7)))
            ->header('Cache-Control', 'private, no-store');
    }
}