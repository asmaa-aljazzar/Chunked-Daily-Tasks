<?php

namespace App\Services;

use App\Models\Chunk;
use App\Models\DayStructure;
use App\Models\User;
use App\Support\ActivityDays;
use Illuminate\Support\Facades\DB;

class DayRhythmHistory
{
    private function definition(User $user, ?DayStructure $rhythm): ?array
    {
        if (!$rhythm) return null;
        $rhythm->loadMissing(['chunks' => fn ($query) => $query->orderBy('sort_order')->orderBy('id')]);
        return [...$rhythm->toArray(), '_location' => $user->settings?->local_time_location];
    }
    public function freezeReferencedDates(User $user, DayStructure $rhythm): void
    {
        $definition = $this->definition($user, $rhythm);
        $dates = $user->tasks()->whereIn('chunk_id', $rhythm->chunks->pluck('id'))->whereDate('planned_date', '<', ActivityDays::today($user)->toDateString())->distinct()->pluck('planned_date');
        foreach ($dates as $date) DB::table('day_rhythm_snapshots')->insertOrIgnore(['user_id' => $user->id, 'date' => substr($date, 0, 10), 'rhythm' => json_encode($definition), 'created_at' => now(), 'updated_at' => now()]);
    }
    public function forDate(User $user, string $date, ?DayStructure $current): ?array
    {
        $today = ActivityDays::today($user)->toDateString();
        $saved = DB::table('day_rhythm_snapshots')->where('user_id', $user->id)->where('date', $date)->first();
        if ($date < $today && $saved) $raw = json_decode($saved->rhythm ?? 'null', true);
        else {
            $rhythm = $current;
            if ($date < $today) {
                $chunkId = $user->tasks()->whereDate('planned_date', $date)->whereNotNull('chunk_id')->orderBy('id')->value('chunk_id');
                $structureId = $chunkId ? Chunk::withTrashed()->whereKey($chunkId)->value('day_structure_id') : null;
                $rhythm = $structureId ? $user->dayStructures()->with(['chunks' => fn ($query) => $query->withTrashed()->orderBy('sort_order')])->find($structureId) ?? $current : $current;
            }
            $raw = $this->definition($user, $rhythm);
            $row = ['user_id' => $user->id, 'date' => $date];
            $value = ['rhythm' => json_encode($raw), 'updated_at' => now(), 'created_at' => now()];
            if ($date === $today) DB::table('day_rhythm_snapshots')->upsert([[...$row, ...$value]], ['user_id', 'date'], ['rhythm', 'updated_at']);
            elseif ($date < $today) { DB::table('day_rhythm_snapshots')->insertOrIgnore([...$row, ...$value]); $raw = json_decode(DB::table('day_rhythm_snapshots')->where($row)->value('rhythm') ?? 'null', true); }
        }
        if (!$raw) return null;
        $model = new DayStructure(); $model->forceFill(array_diff_key($raw, array_flip(['chunks', '_location'])));
        $model->setRelation('chunks', Chunk::hydrate($raw['chunks'] ?? []));
        return app(LocalRhythmTimes::class)->resolve($model, $date, $raw['_location'] ?? null);
    }
    public function replace(User $user, string $date, DayStructure $rhythm): void
    {
        DB::table('day_rhythm_snapshots')->updateOrInsert(['user_id' => $user->id, 'date' => $date], ['rhythm' => json_encode($this->definition($user, $rhythm)), 'created_at' => now(), 'updated_at' => now()]);
    }
}
