<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('themes', fn(Blueprint $table) => $table->string('special_key',32)->nullable()->unique());
        Schema::table('user_settings', fn(Blueprint $table) => $table->boolean('special_decoration_enabled')->default(true));
        $collections = [
            ['daytime','Daytime',299,['primary'=>'#785727','background'=>'#fff4dc','surface'=>'#fffaf0','text'=>'#382d24','accent'=>'#dfaa68'],['primary'=>'#a9bde9','background'=>'#171d33','surface'=>'#252e47','text'=>'#eef1ff','accent'=>'#d2b4e8']],
            ['ocean-tides','Ocean Tides',249,['primary'=>'#236d78','background'=>'#e0f4f3','surface'=>'#f5fcfb','text'=>'#173b44','accent'=>'#72bdc0'],['primary'=>'#77d8d4','background'=>'#102b35','surface'=>'#193f4b','text'=>'#e6fcf9','accent'=>'#9cdac9']],
            ['aurora-dream','Aurora Dream',249,['primary'=>'#6a4d90','background'=>'#f0e8f9','surface'=>'#fffbff','text'=>'#302340','accent'=>'#ce91ba'],['primary'=>'#b3a1ea','background'=>'#19172e','surface'=>'#29223e','text'=>'#f5edff','accent'=>'#79e1c7']],
        ];
        foreach ($collections as [$key,$name,$price,$light,$dark]) {
            DB::table('themes')->insert([
                'user_id'=>null,'special_key'=>$key,'name'=>$name,'mode'=>'light','colors'=>json_encode($light),
                'light_colors'=>json_encode($light),'dark_colors'=>json_encode($dark),'is_active'=>true,
                'is_premium'=>false,'access_tier'=>'individual','price_minor'=>$price,'plan_id'=>null,
                'created_at'=>now(),'updated_at'=>now(),
            ]);
        }
    }
    public function down(): void {
        // Preserve purchased items and saved references when rolling back.
        Schema::table('themes',fn(Blueprint $table)=>$table->dropUnique(['special_key']));
        Schema::table('themes',fn(Blueprint $table)=>$table->dropColumn('special_key'));
        Schema::table('user_settings',fn(Blueprint $table)=>$table->dropColumn('special_decoration_enabled'));
    }
};
