<?php

namespace App\Http\Controllers\Tasks;

use App\Http\Controllers\Controller;
use App\Services\TaskSuggestionService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TaskSuggestionController extends Controller
{
    public function __invoke(Request $request, TaskSuggestionService $service)
    {
        $data = $request->validate([
            'task_id' => ['nullable', 'integer', Rule::exists('tasks', 'id')->where('user_id', $request->user()->id)->whereNull('deleted_at')],
            // Existing titles may predate the shorter title limit.
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'planned_date' => ['required', 'date_format:Y-m-d'],
            'chunk_id' => ['nullable', 'integer'],
            'priority' => ['required', Rule::in(['low', 'medium', 'high'])],
            'estimated_minutes' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:1440'],
            'include_journal' => ['sometimes', 'boolean'],
            'goal_id' => ['nullable', 'integer', Rule::exists('goals', 'id')->where('user_id', $request->user()->id)],
        ]);

        abort_if(($data['include_journal'] ?? false) && !$request->user()->hasPremiumFeatureAccess(), 403, 'Reflection context is available with paid AI suggestions.');
        return response()->json($service->suggest($request->user(), $data));
    }
}
