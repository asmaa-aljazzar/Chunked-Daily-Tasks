<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $now = now();
        foreach ([
            ['name' => 'New Year fireworks', 'motif' => 'fireworks', 'frame' => 'confetti', 'primary_color' => '#e0ad66', 'secondary_color' => '#f8e3ab', 'season' => 'newyear', 'is_active' => true],
            ['name' => 'Ramadan lanterns', 'motif' => 'lanterns', 'frame' => 'glow', 'primary_color' => '#567b76', 'secondary_color' => '#f3cf8b', 'season' => 'custom', 'is_active' => false],
        ] as $decoration) {
            if (!DB::table('decorations')->whereNull('user_id')->where('name', $decoration['name'])->exists()) {
                DB::table('decorations')->insert([...$decoration, 'user_id' => null, 'created_at' => $now, 'updated_at' => $now]);
            }
        }
    }

    // Preserve administrator-edited or selected collections if this software change is rolled back.
    public function down(): void {}
};
