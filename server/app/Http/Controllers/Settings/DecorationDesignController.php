<?php
namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Decoration;
use App\Services\DecorationDesignService;
use Illuminate\Http\Request;

class DecorationDesignController extends Controller
{
    public function __invoke(Request $request, DecorationDesignService $designer): array
    {
        abort_unless(Decoration::canCustomize($request->user()), 403, 'AI decoration design requires a plan with personal decorations.');
        $data = $request->validate([
            'prompt' => ['required', 'string', 'min:3', 'max:500'],
            'consent' => ['required', 'accepted'],
        ]);
        // Only the explicitly entered prompt is sent. User identity is used for
        // local entitlement/allowance checks and is never included in Gemini's payload.
        return $designer->design($request->user(), trim($data['prompt']));
    }
}
