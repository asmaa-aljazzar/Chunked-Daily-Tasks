<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('decorations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('name', 60);
            $table->string('motif', 20);
            $table->string('frame', 20)->default('glow');
            $table->string('primary_color', 7);
            $table->string('secondary_color', 7);
            $table->string('season', 20)->nullable();
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
        Schema::table('user_settings', function (Blueprint $table) {
            $table->foreignId('decoration_id')->nullable()->constrained('decorations')->nullOnDelete();
            $table->string('decoration_mode', 10)->default('auto');
            $table->string('decoration_motion', 10)->default('subtle');
        });
        $now = now();
        DB::table('decorations')->insert([
            ['name' => 'Winter hush', 'motif' => 'snow', 'frame' => 'glow', 'primary_color' => '#a8c7d8', 'secondary_color' => '#e6f4fa', 'season' => 'winter', 'user_id' => null, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['name' => 'Spring bloom', 'motif' => 'petals', 'frame' => 'garland', 'primary_color' => '#d9a4b8', 'secondary_color' => '#a3bda1', 'season' => 'spring', 'user_id' => null, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['name' => 'Summer glow', 'motif' => 'sparkles', 'frame' => 'orbit', 'primary_color' => '#eab868', 'secondary_color' => '#f2dcac', 'season' => 'summer', 'user_id' => null, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['name' => 'Autumn leaves', 'motif' => 'leaves', 'frame' => 'garland', 'primary_color' => '#cf9a68', 'secondary_color' => '#aa704f', 'season' => 'autumn', 'user_id' => null, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['name' => 'Birthday glow', 'motif' => 'balloons', 'frame' => 'confetti', 'primary_color' => '#e5aaaf', 'secondary_color' => '#e9c782', 'season' => 'birthday', 'user_id' => null, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['name' => 'Starry night', 'motif' => 'stars', 'frame' => 'orbit', 'primary_color' => '#8eadd8', 'secondary_color' => '#f6d98b', 'season' => null, 'user_id' => null, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
        ]);
    }

    public function down(): void
    {
        Schema::table('user_settings', function (Blueprint $table) {
            $table->dropConstrainedForeignId('decoration_id');
            $table->dropColumn(['decoration_mode', 'decoration_motion']);
        });
        Schema::dropIfExists('decorations');
    }
};
