<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('user_settings',function(Blueprint $table){
            $table->boolean('decoration_cover_backdrop')->default(false);
            $table->boolean('decoration_profile_enabled')->default(true);
            $table->json('decoration_event_responses')->nullable();
        });
        Schema::table('decorations',fn(Blueprint $table)=>$table->foreignId('theme_id')->nullable()->constrained('themes')->nullOnDelete());
        DB::table('decorations')->whereNull('user_id')->where('name','Summer glow')->where('motif','sparkles')->update(['motif'=>'summer']);
        $now=now();
        foreach (['Eid al-Fitr celebration','Eid al-Adha celebration'] as $name) {
            if(!DB::table('decorations')->whereNull('user_id')->where('name',$name)->exists()) {
                DB::table('decorations')->insert(['user_id'=>null,'name'=>$name,'motif'=>'eid','frame'=>'garland','primary_color'=>'#378f83','secondary_color'=>'#f7c66b','season'=>'custom','is_active'=>false,'created_at'=>$now,'updated_at'=>$now]);
            }
        }
        $palettes=[
           'Winter hush'=>['Glacier light','#396981','#eef6fa','#ffffff','#234354','#b9d6e8','#a9d8ed','#152932','#213d4c','#f0f7fb','#8cb4cd'],
           'Spring bloom'=>['Spring garden','#486d53','#f3f5ea','#fffffa','#284335','#d8a4b5','#a3d3af','#20332c','#30463b','#eef8ee','#e2a8bc'],
           'Summer glow'=>['Sunny seaside','#197797','#fff6df','#fffef7','#264452','#ebad4e','#77d1df','#193340','#254753','#f3faf9','#ffd071'],
           'Autumn leaves'=>['Autumn woodland','#8c532e','#faf0e4','#fffbf5','#543c2a','#c99459','#e1ad72','#32271e','#48372b','#f9efe4','#d39a63'],
           'Birthday glow'=>['Birthday celebration','#a65377','#fff0ed','#fffaf7','#61384c','#f0b56e','#f39dc2','#362634','#4c3344','#fff0ee','#ffd184'],
           'New Year fireworks'=>['New Year celebration','#4d568f','#f7f1e4','#fffaf0','#333b58','#d2a74f','#f0cb7a','#1a2439','#273750','#fff4dd','#adbae8'],
           'Ramadan lanterns'=>['Ramadan evening','#40756c','#f8f3e4','#fffdf4','#2b504b','#d5ac60','#eacb86','#203231','#304541','#fff8e4','#8fc4b5'],
           'Eid al-Fitr celebration'=>['Eid al-Fitr','#26766e','#f9f3dc','#fffdf5','#2c514b','#dfa957','#f5cd77','#183833','#2b4d43','#fff8e4','#96d9c5'],
           'Eid al-Adha celebration'=>['Eid al-Adha','#3b6e85','#f1f7f2','#fffdf7','#2f4c55','#d6b465','#ebcf8a','#1f303a','#334951','#fff7df','#a2d2d3'],
        ];
        foreach($palettes as $collection=>$values){
            [$name,$p,$bg,$sf,$text,$accent,$dp,$dbg,$dsf,$dt,$da]=$values;
            $light=['primary'=>$p,'background'=>$bg,'surface'=>$sf,'text'=>$text,'accent'=>$accent];
            $dark=['primary'=>$dp,'background'=>$dbg,'surface'=>$dsf,'text'=>$dt,'accent'=>$da];
            $theme=DB::table('themes')->whereNull('user_id')->where('name',$name)->first();
            $id=$theme?->id ?? DB::table('themes')->insertGetId(['user_id'=>null,'name'=>$name,'mode'=>'light','colors'=>json_encode($light),'light_colors'=>json_encode($light),'dark_colors'=>json_encode($dark),'is_active'=>true,'is_premium'=>false,'access_tier'=>'free','created_at'=>$now,'updated_at'=>$now]);
            DB::table('decorations')->whereNull('user_id')->where('name',$collection)->whereNull('theme_id')->update(['theme_id'=>$id]);
        }
    }
    public function down(): void {
        Schema::table('decorations',fn(Blueprint $table)=>$table->dropConstrainedForeignId('theme_id'));
        Schema::table('user_settings',fn(Blueprint $table)=>$table->dropColumn(['decoration_cover_backdrop','decoration_profile_enabled','decoration_event_responses']));
        // Leave admin-edited collections and themes intact.
    }
};