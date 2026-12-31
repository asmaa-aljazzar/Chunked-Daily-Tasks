<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function () {
            foreach (['gothic' => 'Gothic', 'vampire' => 'Vampire'] as $key => $name) {
                $theme = DB::table('themes')->whereNull('user_id')->where('name', $name)->first();
                if (!$theme) continue;

                // The purchased theme now contains the decoration. Preserve IDs
                // and artwork, but remove the duplicate standalone free offering.
                DB::table('themes')->where('id', $theme->id)->whereNull('special_key')->update([
                    'special_key' => $key, 'access_tier' => 'individual',
                    'price_minor' => 249, 'plan_id' => null, 'is_premium' => false,
                    'updated_at' => now(),
                ]);
                DB::table('decorations')->whereNull('user_id')->where('theme_id', $theme->id)
                    ->where('name', $name)->where('motif', $key)->update([
                        'is_active' => false, 'show_on_landing' => false, 'updated_at' => now(),
                    ]);
            }
        });
    }

    public function down(): void
    {
        // Purchases and saved preferences must survive a rollback.
    }
};
