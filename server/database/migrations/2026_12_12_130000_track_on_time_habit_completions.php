<?php

use Carbon\CarbonImmutable;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('habit_completions', fn (Blueprint $table) => $table->boolean('completed_on_time')->default(false));

        // Legacy entries only have a last-update time, so use that as the best available evidence.
        DB::table('habit_completions as completion')->join('habits', 'habits.id', '=', 'completion.habit_id')
            ->leftJoin('user_settings', 'user_settings.user_id', '=', 'habits.user_id')
            ->whereColumn('completion.completed_count', '>=', 'completion.target_count')
            ->whereNotNull('completion.updated_at')
            ->select('completion.id', 'completion.completed_on', 'completion.updated_at', 'user_settings.timezone')
            ->chunkById(500, function ($entries) {
                $timezones = timezone_identifiers_list();
                $onTime = $entries->filter(function ($entry) use ($timezones) {
                    $zone = in_array($entry->timezone, $timezones, true) ? $entry->timezone : 'Asia/Amman';
                    return CarbonImmutable::parse($entry->updated_at, 'UTC')->setTimezone($zone)->toDateString() === $entry->completed_on;
                })->pluck('id');

                DB::table('habit_completions')->whereIn('id', $onTime)->update(['completed_on_time' => true]);
            }, 'completion.id', 'id');
    }

    public function down(): void
    {
        Schema::table('habit_completions', fn (Blueprint $table) => $table->dropColumn('completed_on_time'));
    }
};
