<?php

namespace App\Http\Controllers\Tasks;

use App\Http\Controllers\Controller;
use App\Models\Chunk;
use App\Models\Task;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TaskController extends Controller
{
    private const TITLE_MAX_LENGTH = 80;

    // List the signed-in user's tasks, optionally filtered by date or chunk.
    public function index(Request $request)
    {
        // Accept only the filters the Day view uses.
        $filters = $request->validate([
            'planned_date' => ['sometimes', 'date'],
            'chunk_id' => ['sometimes', 'nullable', 'integer'],
            'overdue_before' => ['sometimes', 'date_format:Y-m-d'],
        ]);

        // Keep results private to this user and return them in saved display order.
        $tasks = $request->user()->tasks()
            ->when(isset($filters['planned_date']), fn ($query) => $query->whereDate('planned_date', $filters['planned_date']))
            ->when(array_key_exists('chunk_id', $filters), fn ($query) => $query->where('chunk_id', $filters['chunk_id']))
            ->with(['chunk', 'goal', 'checklistItems'])
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $response = ['tasks' => $tasks];
        if (isset($filters['overdue_before'])) {
            $response['overdue_tasks'] = $request->user()->tasks()
                ->where('planned_date', '<', $filters['overdue_before'])
                ->whereNull('completed_at')
                ->where('pinned', false)
                ->with('goal')
                ->orderByDesc('planned_date')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get();
            $response['unscheduled_tasks'] = $request->user()->tasks()
                ->whereNull('planned_date')
                ->whereNull('completed_at')
                ->with('goal')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get();
        }

        return response()->json($response);
    }

    public function carryPinned(Request $request)
    {
        $data = $request->validate(['today' => ['required', 'date_format:Y-m-d']]);
        $user = $request->user();

        DB::transaction(function () use ($user, $data) {
            $tasks = $user->tasks()->where('pinned', true)->whereNull('completed_at')
                ->where(fn ($query) => $query->whereNull('planned_date')->orWhere('planned_date', '<', $data['today']))
                ->orderBy('id')->lockForUpdate()->get();
            if ($tasks->isEmpty()) {
                return;
            }
            $activeStructure = $user->dayStructures()->find($user->active_day_structure_id);
            $activeChunks = $activeStructure?->chunks()->pluck('id');
            foreach ($tasks as $task) {
                $changes = ['planned_date' => $data['today']];
                if ($task->chunk_id !== null && ! $activeChunks?->contains($task->chunk_id)) {
                    $changes['chunk_id'] = null;
                }
                $this->updateTask($task, $changes);
            }
        });

        return response()->noContent();
    }

    public function review(Request $request)
    {
        $user = $request->user();
        $rules = $this->rules($user->id, partial: true);
        $data = $request->validate([
            'tasks' => ['required', 'array'],
            'tasks.*' => ['required', 'array:id,delete,mark_done,planned_date,chunk_id,pinned'],
            'tasks.*.id' => ['required', 'integer', 'distinct'],
            'tasks.*.delete' => ['sometimes', 'boolean'],
            'tasks.*.mark_done' => ['sometimes', 'boolean'],
            'tasks.*.planned_date' => $rules['planned_date'],
            'tasks.*.chunk_id' => $rules['chunk_id'],
            'tasks.*.pinned' => $rules['pinned'],
        ]);

        $timezone = $user->settings?->timezone;
        $today = now($timezone && in_array($timezone, timezone_identifiers_list(), true) ? $timezone : 'Asia/Amman')->toDateString();
        $result = DB::transaction(function () use ($user, $data, $today) {
            $tasks = $user->tasks()->whereKey(array_column($data['tasks'], 'id'))
                ->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            abort_unless($tasks->count() === count($data['tasks']), 404);
            $updated = [];
            $deleted = [];
            foreach ($data['tasks'] as $change) {
                $task = $tasks[$change['id']];
                if ($change['delete'] ?? false) {
                    abort_unless(count($change) === 2, 422, 'Delete cannot be combined with another action on the same task.');
                    $task->delete();
                    $deleted[] = $task->id;
                    continue;
                }
                abort_if($task->completed_at !== null, 409, 'This task has already been completed. Reload your day.');
                if ($change['mark_done'] ?? false) {
                    abort_unless(count($change) === 2, 422, 'Mark done cannot be combined with another action on the same task.');
                    abort_unless($task->planned_date && $task->planned_date->toDateString() < $today && ! $task->pinned,
                        409, 'Only overdue tasks can be marked done here.');
                    abort_if($task->checklistItems()->whereNull('completed_at')->exists(), 409, 'Complete every checklist step before marking this task done.');
                    $this->updateTask($task, ['completed_at' => now()]);
                    $updated[] = $task->load(['goal', 'checklistItems']);
                    continue;
                }
                unset($change['id'], $change['delete'], $change['mark_done']);
                $this->updateTask($task, $change);
                $updated[] = $task->load(['goal', 'checklistItems']);
            }

            return ['tasks' => $updated, 'deleted_ids' => $deleted];
        });

        return response()->json($result);
    }

    // Create a task for the signed-in user and save its current chunk name.
    public function store(Request $request)
    {
        $user = $request->user();
        // Validate task fields and ensure linked chunks or goals belong to this user.
        $data = $request->validate($this->rules($user->id), [
            'title.max' => 'Keep the task title within :max characters. Put longer details in the description.',
        ]);

        // Save the chunk's current name so task history keeps its label if the chunk changes.
        $chunk = isset($data['chunk_id'])
            ? Chunk::query()->findOrFail($data['chunk_id'])
            : null;

        // Create the task through the user's relationship so user_id is assigned automatically.
        $checklistItems = $data['checklist_items'] ?? [];
        unset($data['checklist_items']);
        $task = DB::transaction(function () use ($user, $data, $chunk, $checklistItems) {
            $task = $user->tasks()->create([
                ...$data,
                'pinned' => empty($data['completed_at']) && ($data['pinned'] ?? false),
                'chunk_name_snapshot' => $chunk?->name,
            ]);
            $this->syncChecklistItems($task, $checklistItems);
            return $task;
        });

        return response()->json($task->load(['chunk', 'goal', 'checklistItems']), 201);
    }

    // Show one task owned by the signed-in user with its related data.
    public function show(Request $request, string $task)
    {
        // Find the task through the user's tasks so another user's task cannot be returned.
        $task = $request->user()->tasks()
            ->with(['chunk', 'goal', 'checklistItems'])
            ->findOrFail($task);

        return response()->json($task);
    }

    // Update a task owned by the signed-in user and refresh its chunk name snapshot.
    public function update(Request $request, string $task)
    {
        $user = $request->user();
        // Find only this user's task, then validate the fields being changed.
        $task = $user->tasks()->findOrFail($task);
        $data = $request->validate($this->rules($user->id, partial: true), [
            'title.max' => 'Keep the task title within :max characters. Put longer details in the description.',
        ]);

        DB::transaction(function () use ($task, $data) {
            $this->updateTask($task, $data);
        });

        return response()->json($task->load(['chunk', 'goal', 'checklistItems']));
    }

    private function updateTask(Task $task, array $data): void
    {
        $checklistItems = $data['checklist_items'] ?? null;
        unset($data['checklist_items']);
        // Refresh the saved chunk name only when the task's chunk is changed.
        if (array_key_exists('chunk_id', $data)) {
            $chunk = $data['chunk_id'] === null
                ? null
                : Chunk::query()->whereKey($data['chunk_id'])->firstOrFail();

            $task->chunk_name_snapshot = $chunk?->name;
        }

        // Save the permitted changes and return the task with its related data.
        $task->fill($data);
        if (array_key_exists('completed_at', $data) && $task->completed_at !== null) {
            $hasIncompleteStep = $checklistItems !== null
                ? collect($checklistItems)->contains(fn ($item) => ! ($item['completed'] ?? false))
                : $task->checklistItems()->whereNull('completed_at')->exists();
            abort_if($hasIncompleteStep, 422, 'Complete every checklist step before marking this task done.');
            $task->pinned = false;
        }
        $task->save();
        if ($checklistItems !== null) {
            $this->syncChecklistItems($task, $checklistItems);
        }
    }

    private function syncChecklistItems(Task $task, array $items): void
    {
        $existing = $task->checklistItems()->lockForUpdate()->get()->keyBy('id');
        $retained = [];
        foreach ($items as $index => $item) {
            if (isset($item['id'])) {
                abort_unless($existing->has($item['id']), 422, 'A checklist step does not belong to this task.');
                $checklistItem = $existing->get($item['id']);
                $checklistItem->title = $item['title'];
                $checklistItem->sort_order = $index;
                $checklistItem->completed_at = ($item['completed'] ?? false)
                    ? ($checklistItem->completed_at ?? now())
                    : null;
                $checklistItem->save();
            } else {
                $checklistItem = $task->checklistItems()->create([
                    'title' => $item['title'],
                    'sort_order' => $index,
                    'completed_at' => ($item['completed'] ?? false) ? now() : null,
                ]);
            }
            $retained[] = $checklistItem->id;
        }
        $task->checklistItems()->whereNotIn('id', $retained ?: [0])->delete();

        if ($retained) {
            $allComplete = ! $task->checklistItems()->whereNull('completed_at')->exists();
            $task->completed_at = $allComplete ? ($task->completed_at ?? now()) : null;
            if ($allComplete) $task->pinned = false;
            $task->save();
        }
    }

    // Soft-delete a task owned by the signed-in user.
    public function destroy(Request $request, string $task)
    {
        // Soft-delete only a task owned by the signed-in user.
        $request->user()->tasks()->findOrFail($task)->delete();

        return response()->noContent();
    }

    public function restoreRecent(Request $request)
    {
        $data = $request->validate(['ids' => 'required|array|max:200', 'ids.*' => 'required|integer|distinct']);
        $tasks = DB::transaction(function () use ($request, $data) {
            $tasks = $request->user()->tasks()->withTrashed()->whereIn('id', $data['ids'])->orderBy('id')->lockForUpdate()->get();
            abort_unless($tasks->count() === count($data['ids']), 404);
            abort_if($tasks->contains(fn (Task $task) => $task->trashed() && $task->deleted_at->lt(now()->subSeconds(35))), 422, 'Undo has expired.');
            $tasks->each(fn (Task $task) => $task->trashed() && $task->restore());
            return $tasks->load(['chunk', 'goal', 'checklistItems']);
        });

        return ['tasks' => $tasks];
    }

    public function reorder(Request $request)
    {
        $data = $request->validate([
            'ids' => 'required|array|min:2|max:500', 'ids.*' => 'required|integer|distinct',
            'date' => 'required|date_format:Y-m-d', 'chunk_id' => 'present|nullable|integer',
        ]);
        $tasks = DB::transaction(function () use ($request, $data) {
            $tasks = $request->user()->tasks()->whereDate('planned_date', $data['date'])
                ->where('chunk_id', $data['chunk_id'])->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            abort_unless($tasks->count() === count($data['ids']) && $tasks->has($data['ids']), 422, 'This chunk changed. Refresh and try again.');
            foreach ($data['ids'] as $index => $id) $tasks[$id]->update(['sort_order' => $index]);
            return $tasks->load(['chunk', 'goal', 'checklistItems']);
        });

        return ['tasks' => $tasks->values()];
    }

    public function reorderChecklist(Request $request, int $task)
    {
        $data = $request->validate(['ids' => 'required|array|min:2|max:200', 'ids.*' => 'required|integer|distinct']);
        return DB::transaction(function () use ($request, $task, $data) {
            $task = $request->user()->tasks()->lockForUpdate()->findOrFail($task);
            $items = $task->checklistItems()->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            abort_unless($items->count() === count($data['ids']) && $items->has($data['ids']), 422, 'This checklist changed. Refresh and try again.');
            foreach ($data['ids'] as $index => $id) $items[$id]->update(['sort_order' => $index]);
            return ['tasks' => [$task->load(['chunk', 'goal', 'checklistItems'])]];
        });
    }

    private function rules(int $userId, bool $partial = false): array
    {
        // Require creation fields for new tasks, but allow omitted fields during updates.
        $required = $partial ? ['sometimes', 'required'] : ['required'];

        // Restrict linked records to this user's data and validate task input.
        return [
            'chunk_id' => [
                'sometimes',
                'nullable',
                'integer',
                Rule::exists('chunks', 'id')->where(fn ($query) => $query
                    ->whereIn('day_structure_id', function ($subquery) use ($userId) {
                        $subquery->select('id')
                            ->from('day_structures')
                            ->where('user_id', $userId);
                    })
                    ->whereNull('deleted_at')),
            ],
            'goal_id' => [
                'sometimes',
                'nullable',
                'integer',
                Rule::exists('goals', 'id')->where('user_id', $userId),
            ],
            'title' => [...$required, 'string', 'max:'.self::TITLE_MAX_LENGTH],
            'description' => ['sometimes', 'nullable', 'string'],
            'estimated_minutes' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:1440'],
            'planned_date' => $partial ? ['sometimes', 'nullable', 'date'] : ['required', 'date'],
            'pinned' => ['sometimes', 'boolean'],
            'priority' => ['sometimes', 'required', Rule::in(['low', 'medium', 'high'])],
            'completed_at' => ['sometimes', 'nullable', 'date'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'checklist_items' => ['sometimes', 'array', 'max:50'],
            'checklist_items.*' => ['required', 'array:id,title,completed'],
            'checklist_items.*.id' => ['sometimes', 'integer', 'distinct'],
            'checklist_items.*.title' => ['required', 'string', 'max:120'],
            'checklist_items.*.completed' => ['sometimes', 'boolean'],
        ];
    }
}
