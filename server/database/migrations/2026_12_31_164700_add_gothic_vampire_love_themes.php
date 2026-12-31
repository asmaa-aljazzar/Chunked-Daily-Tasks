<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $keys = ['primary', 'background', 'surface', 'text', 'accent'];
        $palettes = [
            ['Gothic', ['#594366', '#E9E4EA', '#F8F4F3', '#302835', '#826D8B'], ['#CBB9E4', '#18151E', '#28232F', '#F1EAF4', '#A894BD']],
            ['Vampire', ['#852D43', '#F3E5E3', '#FFF7F4', '#392026', '#B65968'], ['#F19AAE', '#23141B', '#34202A', '#FAE9E9', '#C87587']],
            ['Love', ['#A23F65', '#FCECF0', '#FFF9F7', '#512D3B', '#C56E86'], ['#F3ABC4', '#30202B', '#47303F', '#FCEBF1', '#E395AA']],
        ];

        foreach ($palettes as [$name, $light, $dark]) {
            // Existing catalog and personal themes must not be overwritten.
            if (DB::table('themes')->whereNull('user_id')->where('name', $name)->exists()) {
                continue;
            }

            $light = array_combine($keys, $light);
            $dark = array_combine($keys, $dark);
            DB::table('themes')->insert([
                'user_id' => null, 'name' => $name, 'mode' => 'light',
                'colors' => json_encode($light), 'light_colors' => json_encode($light),
                'dark_colors' => json_encode($dark), 'is_active' => true,
                'is_premium' => false, 'access_tier' => 'free', 'plan_id' => null,
                'price_minor' => null, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        // Keep saved choices and administrator edits intact on rollback.
    }
};
