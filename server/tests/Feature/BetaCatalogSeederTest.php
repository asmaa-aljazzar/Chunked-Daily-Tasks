<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Theme;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BetaCatalogSeederTest extends TestCase
{
    use RefreshDatabase;
    public function test_fresh_database_seed_creates_catalog_only_and_is_safe_to_repeat(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->assertDatabaseCount('users',0);
        $this->assertDatabaseCount('plans',8);
        $this->assertSame([2,4,5,6,7],Plan::where('is_active',true)->where('currency','USD')->where('price','>',0)->orderBy('id')->pluck('id')->all());
        $this->assertSame(['39.05','3.49','34.99','6.99','69.99'],Plan::whereIn('id',[2,4,5,6,7])->orderBy('id')->pluck('price')->map(fn($price)=>number_format((float)$price,2,'.',''))->all());
        $this->assertDatabaseHas('themes',['name'=>'Fireplace','access_tier'=>'all']);
        $this->assertDatabaseHas('themes',['name'=>'sad moments','access_tier'=>'premium']);
        $this->assertDatabaseHas('themes',['name'=>'Daytime','price_minor'=>1699]);
        $this->assertDatabaseHas('decorations',['name'=>'New Year fireworks','is_active'=>true]);
        $this->assertDatabaseCount('focus_rooms',5);
        Plan::find(4)->update(['price'=>4.25]);
        Theme::where('name','Fireplace')->first()->delete();
        $this->seed(DatabaseSeeder::class);
        $this->assertDatabaseCount('plans',8);
        $this->assertDatabaseHas('plans',['id'=>4,'price'=>4.25]);
        $this->assertDatabaseMissing('themes',['name'=>'Fireplace']);
        $this->assertDatabaseCount('users',0);
    }
    public function test_bootstrap_admin_creates_only_owner_and_never_elevates_a_user(): void
    {
        $previous=getenv('CHUNKED_BOOTSTRAP_ADMIN_PASSWORD');
        putenv('CHUNKED_BOOTSTRAP_ADMIN_PASSWORD=fixture-admin-password-123');
        try {
            $existing=User::factory()->create(['role'=>'user','email'=>'existing@example.com']);
            $this->artisan('chunked:bootstrap-admin',['--email'=>$existing->email,'--no-interaction'=>true])->assertFailed();
            $this->assertSame('user',$existing->fresh()->role);
            $this->artisan('chunked:bootstrap-admin',['--email'=>'owner@example.com','--no-interaction'=>true])->assertSuccessful();
            $this->assertDatabaseHas('users',['email'=>'owner@example.com','role'=>'admin']);
            $this->artisan('chunked:bootstrap-admin',['--email'=>'owner@example.com','--no-interaction'=>true])->assertSuccessful();
            $this->assertDatabaseCount('users',2);
            $this->artisan('chunked:bootstrap-admin',['--email'=>'other@example.com','--no-interaction'=>true])->assertFailed();
        } finally { if ($previous===false) putenv('CHUNKED_BOOTSTRAP_ADMIN_PASSWORD'); else putenv('CHUNKED_BOOTSTRAP_ADMIN_PASSWORD='.$previous); }
    }
}
