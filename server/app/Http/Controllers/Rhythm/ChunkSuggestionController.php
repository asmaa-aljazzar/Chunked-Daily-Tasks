<?php

namespace App\Http\Controllers\Rhythm;

use App\Http\Controllers\Controller;
use App\Support\PremiumRhythms;
use App\Services\ChunkSuggestionService;
use Illuminate\Http\Request;

class ChunkSuggestionController extends Controller
{
    private const PARAGRAPH_RULES = ['required', 'string', 'min:10', 'max:4000'];

    public function __invoke(Request $request, string $day_structure, ChunkSuggestionService $service)
    {
        $rhythm = $request->user()->dayStructures()->findOrFail($day_structure);
        PremiumRhythms::authorize($request->user());
        $data = $request->validate([
            'paragraph' => self::PARAGRAPH_RULES,
            'mode' => ['sometimes', 'in:append,flexible'],
            'chunks' => ['required', 'array', 'list', 'min:1', 'max:30'],
            'chunks.*.name' => ['required', 'string', 'max:255'],
            'chunks.*.start_time' => ['nullable', 'date_format:H:i'],
            'chunks.*.end_time' => ['nullable', 'date_format:H:i'],
        ]);

        return response()->json($service->suggest($request->user(), $rhythm, $data));
    }

    public function forNewRhythm(Request $request, ChunkSuggestionService $service)
    {
        PremiumRhythms::authorize($request->user());
        $data = $request->validate(['paragraph' => self::PARAGRAPH_RULES]);

        return response()->json($service->suggest($request->user(), null, [
            ...$data, 'chunks' => [], 'mode' => 'flexible',
        ]));
    }
}
