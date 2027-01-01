<?php

namespace App\Http\Controllers\Rhythm;

use App\Http\Controllers\Controller;
use App\Support\PremiumRhythms;
use App\Models\User;
use App\Services\TaskPlacementSuggestionService;
use App\Services\LocalRhythmTimes;
use App\Support\ActivityDays;
use App\Support\ChunkTimes;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class RhythmSwitchController extends Controller
{
    public function preview(Request $request)
    {
        [$user, $destination, $chunks, $version] = $this->plan($request);

        return [
            'destination_name' => $destination['name'],
            'chunks' => $chunks,
            'version' => $version,
            'tasks' => $this->outgoingTasks($user)->with('chunk:id,name')
                ->orderBy('planned_date')->orderBy('sort_order')->orderBy('id')
                ->get(['id', 'chunk_id', 'title', 'planned_date']),
        ];
    }

    public function suggest(Request $request, TaskPlacementSuggestionService $service)
    {
        [$user, , $chunks, $version] = $this->plan($request);
        $data = $request->validate([
            'version' => 'required|string',
            'task_ids' => 'required|array|list|max:100',
            'task_ids.*' => 'required|integer|distinct',
        ]);
        abort_unless($version === $data['version'], 409, 'The rhythm changed. Reopen the switch preview.');
        $ids = $this->outgoingTasks($user)->whereKey($data['task_ids'])->pluck('id');
        abort_unless($ids->count() === count($data['task_ids']), 409, 'The tasks changed. Reopen the switch preview.');

        return $service->suggest($user, $ids->all(), ActivityDays::today($user)->toDateString(), collect($chunks));
    }

    public function apply(Request $request)
    {
        $data = $request->validate([
            'version' => 'required|string',
            'placements' => 'present|array|list',
            'placements.*' => 'required|array:task_id,chunk_id',
            'placements.*.task_id' => 'required|integer|distinct',
            'placements.*.chunk_id' => 'required|integer|min:1',
        ]);

        return DB::transaction(function () use ($request, $data) {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            [, $destination, $chunks, $version, $rhythm] = $this->plan($request, $user);
            abort_unless($version === $data['version'], 409, 'The rhythm changed. Reopen the switch preview.');

            $tasks = $this->outgoingTasks($user)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $placements = collect($data['placements'])->keyBy('task_id');
            abort_unless($placements->count() === $tasks->count() && $tasks->has($placements->keys()->all()),
                409, 'The tasks changed. Reopen the switch preview.');
            abort_if($placements->contains(fn ($placement) => !isset($chunks[$placement['chunk_id'] - 1])),
                422, 'Choose a destination chunk for every task.');

            if (!$rhythm) {
                $rhythm = $user->dayStructures()->create($destination);
                foreach ($chunks as $chunk) {
                    $rhythm->chunks()->create([
                        'name' => $chunk['name'], 'start_time' => $chunk['start_time'], 'end_time' => $chunk['end_time'],
                        'sort_order' => $chunk['id'],
                    ]);
                }
            }

            $rhythm->load(['chunks' => fn ($query) => $query->orderBy('sort_order')->orderBy('id')->lockForUpdate()]);
            foreach ($tasks as $task) {
                $chunk = $rhythm->chunks[$placements[$task->id]['chunk_id'] - 1];
                $task->forceFill(['chunk_id' => $chunk->id, 'chunk_name_snapshot' => $chunk->name])->save();
            }
            $user->forceFill(['active_day_structure_id' => $rhythm->id])->save();

            return [
                'rhythm' => app(LocalRhythmTimes::class)->resolve($rhythm, ActivityDays::today($user)->toDateString(), $user->settings?->local_time_location),
                'tasks' => $tasks->values()->load(['chunk', 'goal', 'checklistItems']),
            ];
        });
    }

    private function outgoingTasks(User $user)
    {
        $activeRhythm = $user->active_day_structure_id === null
            ? null
            : $user->dayStructures()->find($user->active_day_structure_id);

        return $user->tasks()->whereNull('completed_at')
            ->whereIn('chunk_id', $activeRhythm?->chunks()->select('id') ?? []);
    }

    private function plan(Request $request, ?User $user = null): array
    {
        $locking = $user !== null;
        $user ??= $request->user();
        $data = $request->validate([
            ...LocalRhythmTimes::rules(),
            'use_local_times' => 'sometimes|boolean',
            'include_duha' => 'sometimes|boolean',
            'id' => 'sometimes|required|integer|min:1',
            'template_key' => ['sometimes', 'required', Rule::in(array_keys(config('chunked.day_templates', [])))],
            'name' => 'required_without_all:id,template_key|string|max:255',
            'color_degree' => 'sometimes|nullable|integer|min:0|max:3',
            'chunks' => 'required_without_all:id,template_key|array|list|min:1|max:30',
            'chunks.*.name' => 'required|string|max:255',
            'chunks.*.start_time' => 'nullable|date_format:H:i',
            'chunks.*.end_time' => 'nullable|date_format:H:i',
        ]);
        $rhythm = null;
        if (isset($data['id'])) {
            $query = $user->dayStructures();
            if ($locking) $query->lockForUpdate();
            $rhythm = $query->findOrFail($data['id']);
            $destination = ['name' => $rhythm->name, 'type' => $rhythm->type];
            $query = $rhythm->chunks()->orderBy('sort_order')->orderBy('id');
            if ($locking) $query->lockForUpdate();
            $source = $query->get(['id', 'name', 'start_time', 'end_time'])->toArray();
        } elseif (isset($data['template_key'])) {
            $template = config('chunked.day_templates')[$data['template_key']];
            $destination = ['name' => $template['name'], 'type' => $data['template_key']];
            $source = array_values($template['chunks']);
        } else {
            PremiumRhythms::authorize($user);
            $destination = ['name' => $data['name'], 'type' => 'custom', 'color_degree' => $data['color_degree'] ?? null];
            $source = $data['chunks'];
            ChunkTimes::validate($source);
        }
        if (!empty($data['use_local_times'])) {
            $location = $user->settings?->local_time_location;
            abort_unless($location, 422, 'Set your location before using automatic local times.');
            $data['local_times'] = [...$location, 'include_duha' => (bool) ($data['include_duha'] ?? false)];
        }
        if (! empty($data['local_times'])) {
            abort_unless(isset($data['template_key']), 422, 'Choose a default rhythm to use local times.');
            $destination['local_times'] = $data['local_times'];
            // Validate availability before creating anything. Daily times are resolved on read.
            $local = app(LocalRhythmTimes::class)->calculate($destination['type'], $data['local_times'], ActivityDays::today($user)->toDateString());
            $source = array_map(fn ($chunk) => ['name' => $chunk['name']], $local['chunks']);
        }
        abort_if($rhythm && $rhythm->id === $user->active_day_structure_id, 409, 'This rhythm is already active.');
        $chunks = [];
        foreach ($source as $index => $chunk) {
            $chunks[] = [
                'id' => $index + 1, 'name' => $chunk['name'],
                'start_time' => $chunk['start_time'] ?? null, 'end_time' => $chunk['end_time'] ?? null,
            ];
        }
        abort_if($chunks === [], 422, 'Add a chunk to this rhythm before using it.');
        $version = hash('sha256', json_encode([$user->active_day_structure_id, $destination, $rhythm?->id, $source], JSON_THROW_ON_ERROR));

        return [$user, $destination, $chunks, $version, $rhythm];
    }
}
