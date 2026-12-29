<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class OnboardingController extends Controller
{
    public function show(Request $request): array
    {
        $settings = $request->user()->settings()->first();
        $activeRhythm = $request->user()->dayStructures()->find($request->user()->active_day_structure_id, ['id', 'name', 'type']);
        return ['language' => $settings?->language ?? 'en', 'timezone' => $settings?->timezone ?? 'Asia/Amman',
            'completed' => $settings?->onboarded_at !== null, 'skipped' => $settings?->onboarding_skipped_at !== null,
            'active_rhythm' => $activeRhythm, 'ai_allowed' => (bool) $settings?->onboarding_ai_allowed,
            'answers' => DB::table('onboarding_answers')->where('user_id', $request->user()->id)->pluck('answer', 'question_key')->map(fn ($answer) => json_decode($answer, true))];
    }
    public function update(Request $request): array
    {
        $input = $request->validate([
            'language' => 'sometimes|required|in:en,ar', 'timezone' => ['sometimes', 'required', Rule::in(timezone_identifiers_list())],
            'skip' => 'sometimes|boolean', 'complete' => 'sometimes|boolean', 'ai_allowed' => 'sometimes|boolean',
            'answers' => 'sometimes|array:preferred_work_time,day_style,focus_minutes,planning_goal',
            'answers.preferred_work_time' => 'nullable|in:early_morning,morning,afternoon,evening,night,varies',
            'answers.day_style' => 'nullable|in:gentle,prayer,school,university,work,custom',
            'answers.focus_minutes' => 'nullable|integer|between:5,120', 'answers.planning_goal' => 'nullable|string|max:120',
        ]);
        DB::transaction(function () use ($input, $request) {
            DB::table('users')->where('id', $request->user()->id)->lockForUpdate()->first();
            $settings = $request->user()->settings()->firstOrCreate([]);
            foreach (['language', 'timezone'] as $key) if (isset($input[$key])) $settings->$key = $input[$key];
            if (array_key_exists('ai_allowed', $input)) $settings->onboarding_ai_allowed = $input['ai_allowed'];
            if ($input['skip'] ?? false) $settings->onboarding_skipped_at = now();
            if ($input['complete'] ?? false) { $settings->onboarded_at = now(); $settings->onboarding_skipped_at = null; }
            $settings->save();
            foreach ($input['answers'] ?? [] as $key => $answer) {
                if ($answer === null || $answer === '') DB::table('onboarding_answers')->where('user_id', $request->user()->id)->where('question_key', $key)->delete();
                else DB::table('onboarding_answers')->updateOrInsert(['user_id' => $request->user()->id, 'question_key' => $key], ['answer' => json_encode($answer), 'created_at' => now(), 'updated_at' => now()]);
            }
        });
        return $this->show($request);
    }
}
