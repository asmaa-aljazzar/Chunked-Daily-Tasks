<?php

namespace Database\Seeders;

use App\Models\Plan;
use App\Models\Theme;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class BetaCatalogSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            // A deployment starts from an empty catalog. Never overwrite plans
            // or recreate previously deleted offerings on an existing database.
            if (Plan::query()->exists()) return;
            $plans = [
                ['Premium Monthly','4.99','JOD','month',false,4],
                ['Premium Yearly','39.05','USD','year',true,4],
                ['Chunked Free','0.00','JOD','none',true,2],
                ['Focus Plus Monthly','3.49','USD','month',true,4],
                ['Focus Plus Yearly','34.99','USD','year',true,4],
                ['Study Pro Monthly','6.99','USD','month',true,7],
                ['Study Pro Yearly','69.99','USD','year',true,7],
                ['Founding Member Annual','24.99','JOD','year',false,4],
            ];
            foreach ($plans as [$name,$price,$currency,$interval,$active,$freezes]) {
                Plan::create(['name'=>$name,'price'=>$price,'currency'=>$currency,'billing_interval'=>$interval,
                    'is_active'=>$active,'monthly_freezes'=>$freezes,'features'=>null,'stripe_price_id'=>null]);
            }
            // Seasonal and special collections already come from migrations.
            // These two additional global palettes are public catalog content.
            $themes=[
                ['sad moments','premium',['#5C6B73','#F4F6F7','#E8EBED','#2C3438','#8A9AA3'],['#9BAEBA','#1A1F22','#2D3439','#E0E5E8','#5E6C75']],
                ['Fireplace','all',['#A64B2A','#FDFBF7','#F2EDE4','#2C2621','#E67E22'],['#FF9F43','#1A1614','#2D2622','#EFE6DD','#D35400']],
            ];
            foreach ($themes as [$name,$tier,$light,$dark]) {
                if (Theme::query()->whereNull('user_id')->where('name',$name)->exists()) continue;
                $keys=['primary','background','surface','text','accent'];
                $light=array_combine($keys,$light);$dark=array_combine($keys,$dark);
                Theme::create(['name'=>$name,'mode'=>'light','colors'=>$light,'light_colors'=>$light,'dark_colors'=>$dark,
                    'is_active'=>true,'is_premium'=>$tier==='premium','access_tier'=>$tier,'price_minor'=>null,'plan_id'=>null]);
            }
        });
    }
}
