<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('user_settings', fn (Blueprint $table) => $table->timestamp('onboarded_at')->nullable());
        Schema::create('day_rhythm_snapshots', function (Blueprint $table) {
            $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete(); $table->date('date');
            $table->json('rhythm')->nullable(); $table->timestamps(); $table->unique(['user_id', 'date']);
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('day_rhythm_snapshots');
        Schema::table('user_settings', fn (Blueprint $table) => $table->dropColumn('onboarded_at'));
    }
};
