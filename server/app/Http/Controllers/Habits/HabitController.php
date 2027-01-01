<?php

namespace App\Http\Controllers\Habits;

use App\Http\Controllers\Controller;
use App\Models\Habit;
use App\Models\User;
use App\Support\ActivityDays;
use App\Support\HabitFreezeQuota;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class HabitController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $today = $this->today($user);
        $data = $request->validate([
            'month' => ['sometimes', 'date_format:Y-m', 'prohibits:week'],
            'week' => ['sometimes', 'date_format:Y-m-d'],
        ]);
        $weekly = isset($data['week']);
        $start = $weekly
            ? CarbonImmutable::createFromFormat('!Y-m-d', $data['week'])->startOfWeek(CarbonImmutable::MONDAY)
            : CarbonImmutable::createFromFormat('!Y-m', $data['month'] ?? $today->format('Y-m'));
        $end = $weekly ? $start->addWeek() : $start->addMonth();
        $habits = $this->summaries($user, $today)->with(['completions' => fn ($query) => $query
            ->select('id', 'habit_id', 'completed_on', 'completed_count', 'target_count', 'unit', 'completed_while_frozen')
            ->where('completed_on', '>=', $start->toDateString())
            ->where('completed_on', '<', $end->toDateString())])->orderBy('sort_order')->orderBy('id')->get();
        $completedDays = DB::table('habit_completions')->whereIn('habit_id', $habits->modelKeys())
            ->where('completed_on_time', true)->get(['habit_id', 'completed_on'])->groupBy('habit_id');
        $freezes = DB::table('habit_freezes')->where('user_id', $user->id)->get()->groupBy('habit_id');
        $habits->each(fn (Habit $habit) => $this->setTrackingDetails(
            $habit, $today, $completedDays->get($habit->id, collect())->pluck('completed_on')->all(),
            $freezes->get($habit->id, collect()),
        ));

        $quota = new HabitFreezeQuota($user, $today);
        $uses = $quota->uses();
        $allowance = $quota->allowance();
        $remaining = max(0, $allowance - (clone $uses)->count());
        $usedToday = $uses->where('used_on', $today->toDateString())->exists();

        return response()->json([
            'today' => $today->toDateString(),
            'timezone' => $today->timezoneName,
            'month' => $weekly ? null : $start->format('Y-m'),
            'week' => $weekly ? $start->toDateString() : null,
            'habits' => $habits,
            'freeze_available' => $remaining > 0 && ! $usedToday && $this->hasLowEnergy($user, $today->toDateString()),
            'freeze_balance' => $remaining,
            'freeze_limit' => $allowance,
            'freeze_refills_on' => $quota->refillsOn(),
            'freeze_used_today' => $usedToday,
            'intention' => $user->settings?->habit_intention,
            'has_guidance_context' => $user->reflections()->whereDate('to_date', '>=', $today->subDays(7)->toDateString())
                ->whereDate('to_date', '<=', $today->toDateString())
                ->where(fn ($query) => $query->whereNotNull('energy')->orWhere('note', '<>', ''))->exists(),
            'chunks' => $user->activeDayStructure?->chunks()->orderBy('sort_order')->get(['id', 'name']) ?? [],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $habit = new Habit;
        $this->updateSchedule($habit, $request);
        $request->user()->habits()->save($habit);

        return response()->json($this->summary($request->user(), $habit->id, $this->today($request->user())), 201);
    }

    public function update(Request $request, int $habit): JsonResponse
    {
        $model = $request->user()->habits()->findOrFail($habit);
        if ($request->has('archived')) {
            $request->validate(['archived' => ['required', 'boolean']]);
            $model->archived_at = $request->boolean('archived') ? ($model->archived_at ?? now()) : null;
        } else {
            $this->updateSchedule($model, $request);
        }
        $model->save();

        return response()->json($this->summary($request->user(), $habit, $this->today($request->user())));
    }

    public function destroy(Request $request, int $habit): JsonResponse
    {
        $request->user()->habits()->findOrFail($habit)->delete();

        return response()->json(null, 204);
    }

    public function destroyMany(Request $request): JsonResponse
    {
        $data = $request->validate(['ids' => 'required|array|max:500', 'ids.*' => 'required|integer|distinct']);
        DB::transaction(function () use ($request, $data) {
            $habits = $request->user()->habits()->whereIn('id', $data['ids'])->orderBy('id')->lockForUpdate()->get();
            abort_unless($habits->count() === count($data['ids']), 404);
            $habits->each(fn (Habit $habit) => $habit->delete());
        });

        return response()->json(null, 204);
    }

    public function reorder(Request $request): JsonResponse
    {
        $data = $request->validate(['ids' => 'required|array|min:2|max:500', 'ids.*' => 'required|integer|distinct']);
        DB::transaction(function () use ($request, $data) {
            $habits = $request->user()->habits()->whereNull('archived_at')->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            abort_unless($habits->count() === count($data['ids']) && $habits->has($data['ids']), 422, 'Your active habits changed. Refresh and try again.');
            foreach ($data['ids'] as $position => $id) {
                $habits[$id]->sort_order = $position;
                $habits[$id]->save();
            }
        });

        return response()->json(null, 204);
    }

    public function checkIn(Request $request, int $habit): JsonResponse
    {
        $data = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
            'completed' => ['required_without:amount', 'prohibits:amount', 'boolean'],
            'amount' => ['required_without:completed', 'numeric', 'decimal:0,2', 'between:0,999999'],
            'complete_frozen' => ['sometimes', 'boolean'],
        ]);
        $user = $request->user();
        $today = $this->today($user);
        $date = $data['date'];
        abort_if($date > $today->toDateString(), 409, 'You can log progress once that day arrives.');

        $summary = DB::transaction(function () use ($user, $habit, $today, $date, $data) {
            $model = $user->habits()->whereNull('archived_at')->lockForUpdate()->findOrFail($habit);
            $entry = $model->completions()->whereDate('completed_on', $date)->first();
            $target = $entry?->target_count ?? $model->daily_target;
            $unit = $entry ? $entry->unit : $model->unit;
            $amount = isset($data['amount']) ? (float) $data['amount'] : ((bool) $data['completed'] ? $target : 0);
            $freeze = DB::table('habit_freezes')->where('habit_id', $habit)->where('frozen_on', $date);
            $frozenToday = $date === $today->toDateString() && $freeze->exists();
            $completingFrozen = $frozenToday && ($data['complete_frozen'] ?? false) && $amount >= $target;
            abort_if($frozenToday && ($entry?->completed_count ?? 0) < $target && ! $completingFrozen,
                409, 'Undo today’s freeze before logging progress.');
            $gold = $amount >= $target && ($completingFrozen || $entry?->completed_while_frozen);
            $onTime = $amount >= $target && (($entry?->completed_count ?? 0) >= $target
                ? $entry->completed_on_time : $date === $today->toDateString());
            if ($completingFrozen) {
                $freeze->where('gold_earned', false)->update(['gold_earned' => true]);
            }
            $startsOn = CarbonImmutable::instance($model->created_at)->setTimezone($today->timezone)->startOfDay();
            if ($amount > 0 && ! $entry) {
                $weekday = CarbonImmutable::parse($date)->dayOfWeek;
                $scheduled = $date >= $startsOn->toDateString() && in_array($weekday, array_map('intval', $model->weekdays), true);
                $initialBackfill = $date < $startsOn->toDateString() && $date >= $startsOn->subDays(3)->toDateString();
                abort_unless($scheduled || $initialBackfill, 409, 'Choose a scheduled day or a date up to three days before the habit started.');
                DB::table('habit_completions')->insert([
                    'habit_id' => $model->id,
                    'completed_on' => $date,
                    'completed_count' => $amount,
                    'target_count' => $target,
                    'unit' => $unit,
                    'completed_while_frozen' => $gold,
                    'completed_on_time' => $onTime,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            } elseif ($amount > 0) {
                $entry->completed_count = $amount;
                $entry->completed_while_frozen = $gold;
                $entry->completed_on_time = $onTime;
                $entry->save();
            } elseif ($entry) {
                $entry->delete();
            }

            return [
                ...$this->summary($user, $habit, $today)->toArray(),
                'completion' => $amount > 0 ? [
                    'completed_on' => $date, 'completed_count' => $amount, 'target_count' => $target, 'unit' => $unit,
                    'completed_while_frozen' => $gold,
                ] : null,
            ];
        });

        return response()->json($summary);
    }

    public function freeze(Request $request, ?int $habit = null): JsonResponse
    {
        $data = $request->validate([
            'frozen' => ['required', 'boolean'],
            'date' => ['sometimes', 'required', 'date_format:Y-m-d'],
        ]);
        $user = $request->user();
        $today = $this->today($user);
        $date = $today->toDateString();
        abort_if(isset($data['date']) && $data['date'] !== $date, 409, 'Freezes can only be changed on the day they are used.');
        DB::transaction(function () use ($user, $habit, $today, $date, $data) {
            User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $freeze = DB::table('habit_freezes')->where('user_id', $user->id)->where('frozen_on', $date);
            $quota = new HabitFreezeQuota($user, $today);
            $uses = $quota->uses();
            $todayUse = (clone $uses)->where('used_on', $date);
            $models = $user->habits()->when($habit !== null, fn ($query) => $query->whereKey($habit))
                ->orderBy('id')->lockForUpdate()->get();
            abort_if($habit !== null && $models->isEmpty(), 404);
            if (! $data['frozen']) {
                $undo = (clone $freeze)->when($habit !== null, fn ($query) => $query->where('habit_id', $habit));
                DB::table('habit_completions')->where('completed_on', $date)->where('completed_while_frozen', true)
                    ->whereIn('habit_id', (clone $undo)->select('habit_id'))->update(['completed_while_frozen' => false]);
                $undo->delete();
                if (! $freeze->exists()) {
                    $todayUse->delete();
                }
                return;
            }
            $existing = $freeze->pluck('habit_id')->map(fn ($id) => (int) $id);
            $eligible = $models->filter(fn (Habit $model) => ! $model->archived_at
                && in_array($today->dayOfWeek, array_map('intval', $model->weekdays), true)
                && ! $model->completions()->whereDate('completed_on', $date)->whereColumn('completed_count', '>=', 'target_count')->exists());
            abort_if($eligible->isEmpty(), 409, 'Choose an unfinished habit scheduled for today.');
            if ($eligible->every(fn (Habit $model) => $existing->contains($model->id))) {
                return;
            }
            abort_if($todayUse->exists() || ! $this->hasLowEnergy($user, $date) || $uses->count() >= $quota->allowance(),
                409, 'No habit freeze is available today.');
            $uses->insert(['user_id' => $user->id, 'used_on' => $date]);
            DB::table('habit_freezes')->insert($eligible->map(fn (Habit $model) => [
                'user_id' => $user->id, 'habit_id' => $model->id, 'frozen_on' => $date,
            ])->values()->all());
        });

        return response()->json(['ok' => true]);
    }

    private function hasLowEnergy(User $user, string $date): bool
    {
        return $user->reflections()->whereDate('from_date', $date)->whereDate('to_date', $date)
            ->latest('id')->first()?->energy === 'low';
    }

    private function today(User $user): CarbonImmutable
    {
        return ActivityDays::today($user);
    }

    private function summary(User $user, int $id, CarbonImmutable $today): Habit
    {
        $habit = $this->summaries($user, $today)->findOrFail($id);
        $days = DB::table('habit_completions')->where('habit_id', $id)
            ->where('completed_on_time', true)->pluck('completed_on')->all();

        $freezes = DB::table('habit_freezes')->where('habit_id', $id)->get(['frozen_on', 'gold_earned']);

        return $this->setTrackingDetails($habit, $today, $days, $freezes);
    }

    private function setTrackingDetails(Habit $habit, CarbonImmutable $today, array $days, \Illuminate\Support\Collection $freezes): Habit
    {
        $frozenDays = $freezes->pluck('frozen_on')->all();
        return $habit->setAttribute('starts_on', $habit->created_at->copy()->setTimezone($today->timezone)->toDateString())
            ->setAttribute('frozen_days', $frozenDays)
            ->setAttribute('freeze_gold_earned_today', (bool) $freezes->firstWhere('frozen_on', $today->toDateString())?->gold_earned)
            ->setAttribute('streak', ActivityDays::streak($today, $days, array_map('intval', $habit->weekdays), $frozenDays));
    }

    private function summaries(User $user, CarbonImmutable $today): Builder
    {
        return Habit::query()->whereBelongsTo($user)->withCount([
            'completions' => fn ($query) => $query->whereColumn('completed_count', '>=', 'target_count'),
            'completions as recent_completions_count' => fn ($query) => $query->whereColumn('completed_count', '>=', 'target_count')
                ->whereBetween('completed_on', [$today->subDays(13)->toDateString(), $today->toDateString()]),
        ])
            ->withExists(['completions as checked_in_today' => fn ($query) => $query->whereDate('completed_on', $today->toDateString())
                ->whereColumn('completed_count', '>=', 'target_count')]);
    }

    private function updateSchedule(Habit $habit, Request $request): void
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:2000'],
            'goal' => ['sometimes', 'nullable', 'string', 'max:240'],
            'weekdays' => ['required', 'array', 'list', 'min:1', 'max:7'],
            'weekdays.*' => ['required', 'integer', 'between:0,6', 'distinct'],
            'color' => ['sometimes', 'nullable', 'regex:/^#[0-9a-f]{6}$/i'],
            'symbol' => ['bail', 'sometimes', 'nullable', 'string', 'max:24', function ($attribute, $value, $fail) use ($request, $habit) {
                if (\App\Support\DecorationSymbols::isSymbol($value)) {
                    if ($value !== $habit->symbol && !\App\Support\DecorationSymbols::allows($request->user(), $value)) $fail('This decoration is not unlocked.');
                    return;
                }
                if (preg_match('/\A🔥\x{FE0F}?\z/u', $value)) {
                    $fail('The fire symbol is reserved for streaks.');
                    return;
                }
                if (! in_array($value, HabitIconController::ICONS, true)
                    && ! preg_match('/\A\p{Extended_Pictographic}\x{FE0F}?(?:\p{Emoji_Modifier})?\z/u', $value)) {
                    $fail('Choose an icon or emoji from the symbol picker.');
                }
            }],
            'animated' => ['sometimes', 'boolean'],
            'daily_target' => ['sometimes', 'required', 'numeric', 'decimal:0,2', 'between:0.01,999999'],
            'unit' => ['sometimes', 'nullable', 'string', 'max:32'],
            'monthly_goal' => ['sometimes', 'nullable', 'integer', 'between:1,31'],
            'weekly_goal' => ['sometimes', 'nullable', 'integer', 'between:1,7'],
            'add_to_day' => ['sometimes', 'boolean'],
            'planned_time' => ['sometimes', 'nullable', 'date_format:H:i'],
            'chunk_id' => ['sometimes', 'nullable', 'integer'],
        ]);
        if (isset($data['daily_target']) && floor((float) $data['daily_target']) !== (float) $data['daily_target']
            && (float) $data['daily_target'] !== $habit->daily_target) {
            throw ValidationException::withMessages(['daily_target' => 'Use a whole number for the daily target.']);
        }
        if (! empty($data['chunk_id']) && (int) $data['chunk_id'] !== $habit->chunk_id
            && ! $request->user()->activeDayStructure?->chunks()->whereKey($data['chunk_id'])->exists()) {
            throw ValidationException::withMessages(['chunk_id' => 'Choose a chunk from your active rhythm.']);
        }
        $habit->forceFill(collect($data)->only(['goal', 'color', 'symbol', 'animated', 'daily_target', 'unit',
            'monthly_goal', 'weekly_goal', 'add_to_day', 'planned_time', 'chunk_id'])->all());
        $habit->title = $data['title'];
        $habit->description = $data['description'] ?? null;
        $habit->weekdays = array_map('intval', $data['weekdays']);
    }
}
