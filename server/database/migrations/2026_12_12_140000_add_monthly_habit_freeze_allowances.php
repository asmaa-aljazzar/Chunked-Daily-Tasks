<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('plans', fn (Blueprint $table) => $table->unsignedTinyInteger('monthly_freezes')->nullable());
        DB::table('plans')->orderBy('id')->eachById(function ($plan) {
            $allowance = (float) $plan->price === 0.0 ? 2 : (preg_match('/\bpro\b/i', $plan->name) ? 7 : 4);
            DB::table('plans')->where('id', $plan->id)->update(['monthly_freezes' => $allowance]);
        });

        Schema::create('habit_freeze_allowances', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('month_start');
            $table->unsignedTinyInteger('allowance');
            $table->primary(['user_id', 'month_start']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('habit_freeze_allowances');
        Schema::table('plans', fn (Blueprint $table) => $table->dropColumn('monthly_freezes'));
    }
};
