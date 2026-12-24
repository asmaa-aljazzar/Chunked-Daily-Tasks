<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_settings', function (Blueprint $table) {
            $table->json('local_time_location')->nullable();
            $table->boolean('local_times_onboarding_seen')->default(false);
        });
        // Preserve locations already chosen through a prayer/daylight rhythm.
        $seen = [];
        foreach (DB::table('day_structures')->whereNotNull('local_times')->orderByDesc('id')->get(['user_id', 'local_times']) as $rhythm) {
            if (isset($seen[$rhythm->user_id])) continue;
            $location = array_intersect_key(json_decode($rhythm->local_times, true) ?? [], array_flip(['city', 'country', 'method']));
            if (count($location) !== 3) continue;
            DB::table('user_settings')->updateOrInsert(['user_id' => $rhythm->user_id], [
                'local_time_location' => json_encode($location), 'local_times_onboarding_seen' => true, 'updated_at' => now(),
            ]);
            $seen[$rhythm->user_id] = true;
        }
    }

    public function down(): void
    {
        Schema::table('user_settings', fn (Blueprint $table) => $table->dropColumn(['local_time_location', 'local_times_onboarding_seen']));
    }
};
