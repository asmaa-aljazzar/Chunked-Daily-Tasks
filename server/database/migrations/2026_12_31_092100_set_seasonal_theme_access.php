<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
    public function up(): void {
        $seasons = DB::table('decorations')->whereNull('user_id')->whereIn('season',['winter','spring','summer','autumn'])->whereNotNull('theme_id')->pluck('theme_id');
        $newYear = DB::table('decorations')->whereNull('user_id')->where('season','newyear')->whereNotNull('theme_id')->pluck('theme_id');
        DB::table('themes')->whereNull('user_id')->whereNull('special_key')->whereIn('id',$seasons)->whereNotIn('id',$newYear)->whereIn('access_tier',['free','all','premium'])->update(['access_tier'=>'premium','is_premium'=>true,'plan_id'=>null,'price_minor'=>null]);
        DB::table('themes')->whereNull('user_id')->whereNull('special_key')->whereIn('id',$newYear)->update(['access_tier'=>'free','is_premium'=>false,'plan_id'=>null,'price_minor'=>null]);
    }
    public function down(): void {
        // Keep explicit administrator access decisions and customer ownership intact.
    }
};
