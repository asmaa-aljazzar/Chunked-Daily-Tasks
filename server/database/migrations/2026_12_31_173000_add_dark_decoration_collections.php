<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        foreach ([
            ['Gothic', 'gothic', 'garland', '#8C739F', '#D7C5E8'],
            ['Vampire', 'vampire', 'orbit', '#A83856', '#F1A9BE'],
        ] as [$name, $motif, $frame, $primary, $secondary]) {
            if (DB::table('decorations')->whereNull('user_id')->where('name', $name)->exists()) continue;
            $themeId = DB::table('themes')->whereNull('user_id')->where('name', $name)->value('id');
            DB::table('decorations')->insert([
                'name' => $name, 'user_id' => null, 'theme_id' => $themeId,
                'motif' => $motif, 'frame' => $frame, 'primary_color' => $primary,
                'secondary_color' => $secondary, 'season' => null, 'is_active' => true,
                'access_tier' => 'free', 'price_minor' => null, 'show_on_landing' => false,
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        // Preserve user selections and any administrator changes.
    }
};
