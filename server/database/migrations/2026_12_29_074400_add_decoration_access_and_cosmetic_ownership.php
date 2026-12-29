<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void {
        // Preserve all prior Sprout purchases and ownership; the same ledger
        // now supports other cosmetic item keys as well.
        Schema::rename('sprout_owned_items','cosmetic_owned_items');
        Schema::rename('sprout_checkouts','cosmetic_checkouts');
        Schema::table('decorations',function(Blueprint $table){
            $table->string('access_tier',16)->default('free');
            $table->unsignedInteger('price_minor')->nullable(); // USD cents
        });
        // Only the two permanent, non-seasonal collections receive new tiers.
        // Seasonal availability and administrator-edited artwork stay untouched.
        $now=now();
        foreach([
            ['name'=>'Firelight','motif'=>'fire','frame'=>'glow','primary_color'=>'#b66a35','secondary_color'=>'#ffd3a2','access_tier'=>'premium','price_minor'=>null],
            ['name'=>'Flowing water','motif'=>'water','frame'=>'orbit','primary_color'=>'#48afc0','secondary_color'=>'#b9e8ed','access_tier'=>'individual','price_minor'=>175],
        ] as $seed){
            $existing=DB::table('decorations')->whereNull('user_id')->where('name',$seed['name'])->first();
            if($existing) DB::table('decorations')->where('id',$existing->id)->update(['access_tier'=>$seed['access_tier'],'price_minor'=>$seed['price_minor']]);
            else DB::table('decorations')->insert([...$seed,'user_id'=>null,'season'=>null,'is_active'=>true,'created_at'=>$now,'updated_at'=>$now]);
        }
    }
    public function down(): void {
        Schema::table('decorations',fn(Blueprint $table)=>$table->dropColumn(['access_tier','price_minor']));
        Schema::rename('cosmetic_checkouts','sprout_checkouts');
        Schema::rename('cosmetic_owned_items','sprout_owned_items');
    }
};
