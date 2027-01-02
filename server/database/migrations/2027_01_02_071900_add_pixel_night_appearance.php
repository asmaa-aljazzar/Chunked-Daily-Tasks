<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function () {
            $name = 'Pixel Night';
            $theme = DB::table('themes')->whereNull('user_id')->where('name', $name)->first();
            $light = ['primary'=>'#65528B','background'=>'#EFE8F6','surface'=>'#FBF7FF','text'=>'#342949','accent'=>'#BC7A51'];
            $dark = ['primary'=>'#B5A4ED','background'=>'#141428','surface'=>'#24223C','text'=>'#F5F0FF','accent'=>'#FFD7A3'];
            $themeId = $theme?->id ?? DB::table('themes')->insertGetId([
                'user_id'=>null,'name'=>$name,'mode'=>'light','colors'=>json_encode($light),
                'light_colors'=>json_encode($light),'dark_colors'=>json_encode($dark),
                'is_active'=>true,'is_premium'=>false,'access_tier'=>'free','plan_id'=>null,
                'price_minor'=>null,'created_at'=>now(),'updated_at'=>now(),
            ]);
            if (!DB::table('decorations')->whereNull('user_id')->where('name',$name)->exists()) {
                DB::table('decorations')->insert([
                    'name'=>$name,'user_id'=>null,'theme_id'=>$themeId,'motif'=>'pixel-night','frame'=>'orbit',
                    'primary_color'=>'#9C8ACF','secondary_color'=>'#FFD7A3','season'=>null,'is_active'=>true,
                    'access_tier'=>'free','price_minor'=>null,'show_on_landing'=>false,'created_at'=>now(),'updated_at'=>now(),
                ]);
            }
        });
    }

    public function down(): void
    {
        // Preserve selections and administrator edits; like prior catalog migrations.
    }
};
