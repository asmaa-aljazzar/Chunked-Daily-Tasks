<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('habit_freezes', fn (Blueprint $table) => $table->boolean('gold_earned')->default(false));

        DB::table('habit_freezes')->whereExists(fn ($query) => $query->selectRaw('1')
            ->from('habit_completions')
            ->whereColumn('habit_completions.habit_id', 'habit_freezes.habit_id')
            ->whereColumn('habit_completions.completed_on', 'habit_freezes.frozen_on')
            ->where('completed_while_frozen', true))->update(['gold_earned' => true]);
    }

    public function down(): void
    {
        Schema::table('habit_freezes', fn (Blueprint $table) => $table->dropColumn('gold_earned'));
    }
};
