<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('themes',function(Blueprint $table){
            $table->unsignedInteger('price_minor')->nullable()->after('access_tier');
        });
        $official = [
            [
                'name'=>'Quiet forest','access_tier'=>'premium','price_minor'=>null,
                'light'=>['primary'=>'#41694A','background'=>'#E5EDE4','surface'=>'#F7F9F5','text'=>'#263D2D','accent'=>'#A58658'],
                'dark'=>['primary'=>'#9AC5A3','background'=>'#172822','surface'=>'#253B2F','text'=>'#EDF7EE','accent'=>'#D6BB83'],
            ],
            [
                'name'=>'Twilight aurora','access_tier'=>'individual','price_minor'=>175,
                'light'=>['primary'=>'#725A9A','background'=>'#EFEBF7','surface'=>'#FBF9FE','text'=>'#392F52','accent'=>'#D18CA8'],
                'dark'=>['primary'=>'#B7A4EA','background'=>'#211D36','surface'=>'#342D4A','text'=>'#F4EFFF','accent'=>'#E6A5BE'],
            ],
        ];
        foreach($official as $item) {
            // Never overwrite an existing user-authored or admin-authored theme.
            if(DB::table('themes')->whereNull('user_id')->where('name',$item['name'])->exists()) continue;
            DB::table('themes')->insert([
                'user_id'=>null,'name'=>$item['name'],'mode'=>'light','colors'=>json_encode($item['light']),
                'light_colors'=>json_encode($item['light']),'dark_colors'=>json_encode($item['dark']),
                'is_active'=>true,'is_premium'=>$item['access_tier']==='premium',
                'access_tier'=>$item['access_tier'],'price_minor'=>$item['price_minor'],'plan_id'=>null,
                'created_at'=>now(),'updated_at'=>now(),
            ]);
        }
    }

    public function down(): void
    {
        // Preserve the added themes and any saved references on rollback. Mark
        // individually priced themes unavailable when their price column is absent.
        DB::table('themes')->where('access_tier','individual')->update(['access_tier'=>'premium','is_premium'=>true,'is_active'=>false]);
        Schema::table('themes',fn(Blueprint $table)=>$table->dropColumn('price_minor'));
    }
};
