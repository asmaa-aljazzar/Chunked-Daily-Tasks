<?php

namespace App\Http\Controllers\Rhythm;

use App\Http\Controllers\Controller;
use App\Support\PremiumRhythms;
use App\Services\DayRhythmHistory;
use App\Support\ActivityDays;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DayRhythmHistoryController extends Controller
{
    public function update(Request $request, string $date, DayRhythmHistory $history)
    {
        $request->merge(['date' => $date]);
        $data = $request->validate(['date' => 'required|date_format:Y-m-d', 'id' => 'nullable|integer|required_without_all:template_key,name',
            'template_key' => ['nullable', \Illuminate\Validation\Rule::in(array_keys(config('chunked.day_templates', [])))],
            'name' => 'nullable|string|max:255', 'color_degree' => 'nullable|integer|between:0,3',
            'chunks' => 'required_with:name|array|list|min:1|max:30', 'chunks.*.name' => 'required|string|max:255',
            'chunks.*.start_time' => 'nullable|date_format:H:i', 'chunks.*.end_time' => 'nullable|date_format:H:i',
            'use_local_times' => 'sometimes|boolean', 'include_duha' => 'sometimes|boolean',
        ]);
        abort_unless($date < ActivityDays::today($request->user())->toDateString(), 422, 'Use the normal rhythm chooser for today and future days.');
        return DB::transaction(function () use ($request, $date, $data, $history) {
            $user = $request->user(); DB::table('users')->where('id', $user->id)->lockForUpdate()->first();
            if (!empty($data['id'])) $rhythm = $user->dayStructures()->with('chunks')->findOrFail($data['id']);
            else {
                $isTemplate = !empty($data['template_key']);
                if (!$isTemplate) PremiumRhythms::authorize($user);
                // A free default selection cannot smuggle custom chunks or a custom name.
                abort_if($isTemplate && (isset($data['name']) || isset($data['chunks'])), 422, 'Choose a default rhythm or create a custom rhythm.');
                $template = config('chunked.day_templates.'.($data['template_key'] ?? ''), []);
                $chunks = $isTemplate ? ($template['chunks'] ?? []) : ($data['chunks'] ?? []);
                abort_unless($chunks, 422, 'Add at least one chunk.');
                \App\Support\ChunkTimes::validate($chunks);
                $rhythm = $user->dayStructures()->create(['name' => $data['name'] ?? $template['name'], 'type' => $data['template_key'] ?? 'custom', 'color_degree' => $data['color_degree'] ?? null]);
                foreach ($chunks as $index => $chunk) $rhythm->chunks()->create(['name' => $chunk['name'], 'start_time' => $chunk['start_time'] ?? null, 'end_time' => $chunk['end_time'] ?? null, 'sort_order' => $index + 1]);
                if ($data['use_local_times'] ?? false) { abort_unless($user->settings?->local_time_location, 422, 'Set your local-time location first.'); $rhythm->local_times = [...$user->settings->local_time_location, 'include_duha' => (bool) ($data['include_duha'] ?? false)]; $rhythm->save(); }
                $rhythm->load('chunks');
            }
            $byName = $rhythm->chunks->keyBy(fn ($chunk) => mb_strtolower(trim($chunk->name)));
            foreach ($user->tasks()->with('chunk')->whereDate('planned_date', $date)->lockForUpdate()->get() as $task) {
                if ($task->chunk_id === null) continue;
                $match = $byName->get(mb_strtolower(trim($task->chunk?->name ?? $task->chunk_name_snapshot ?? '')));
                $task->forceFill(['chunk_id' => $match?->id, 'chunk_name_snapshot' => $match?->name ?? $task->chunk_name_snapshot])->save();
            }
            $history->replace($user, $date, $rhythm);
            return ['rhythm' => $history->forDate($user, $date, $rhythm)];
        });
    }
}
