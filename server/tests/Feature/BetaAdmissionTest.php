<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\BetaAccessRequest;
use App\Support\BetaAdmission;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class BetaAdmissionTest extends TestCase
{
    use RefreshDatabase;

    private function enabled(): void
    {
        config(['app.beta_invite_only'=>true,'app.beta_access_user_ids'=>'']);
        Notification::fake();
    }
    private function requestAccess(string $email='tester@example.com'): BetaAccessRequest
    {
        $this->postJson('/api/public/beta-access',['name'=>'Tester','email'=>$email,'sample_data'=>true])->assertStatus(202);
        return BetaAccessRequest::where('email',$email)->firstOrFail();
    }
    private function invite(User $admin, BetaAccessRequest $row, int $max=5): string
    {
        $response=$this->actingAs($admin)->postJson('/api/admin/beta-requests/'.$row->id.'/approve',['max_uses'=>$max])->assertOk()->assertHeader('Cache-Control','no-store, private');
        $url=$response->json('invite_url');
        $this->assertStringContainsString('/register#beta=',$url);
        $token=explode('#beta=',$url)[1];
        $this->assertNotEquals($token,$row->fresh()->invite_hash);
        $this->assertEquals(hash('sha256',$token),$row->fresh()->invite_hash);
        $this->assertArrayNotHasKey('invite_hash',$response->json('request'));
        auth()->guard('web')->logout();auth()->forgetGuards();auth()->shouldUse('web');
        return $token;
    }
    private function register(string $email, ?string $token=null)
    {
        return $this->postJson('/register',['name'=>'Tester','email'=>$email,'password'=>'password','password_confirmation'=>'password','invite_token'=>$token]);
    }
    public function test_public_request_is_idempotent_and_admin_only_review(): void
    {
        $this->enabled();
        $row=$this->requestAccess();
        $this->requestAccess();
        $this->assertDatabaseCount('beta_access_requests',1);
        $this->postJson('/api/admin/beta-requests/'.$row->id.'/approve')->assertUnauthorized();
        $member=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $this->actingAs($member)->postJson('/api/admin/beta-requests/'.$row->id.'/approve')->assertForbidden();
        auth()->guard('web')->logout();auth()->forgetGuards();auth()->shouldUse('web');
        $this->register('tester@example.com')->assertUnprocessable()->assertJsonValidationErrors('invite_token');
        $this->assertDatabaseMissing('users',['email'=>'tester@example.com']);
    }
    public function test_first_signup_is_email_bound_and_five_successful_accounts_are_the_limit(): void
    {
        $this->enabled();$row=$this->requestAccess();
        $admin=User::factory()->create(['role'=>'admin','email_verified_at'=>now()]);
        $token=$this->invite($admin,$row);
        $this->register('someone@example.com',$token)->assertUnprocessable();
        $this->register('tester@example.com',$token)->assertNoContent();
        $this->register('tester2@example.com',$token)->assertUnprocessable();
        User::where('email','tester@example.com')->firstOrFail()->markEmailAsVerified();
        foreach(range(2,5) as $i)$this->register('tester'.$i.'@example.com',$token)->assertNoContent();
        $this->register('tester6@example.com',$token)->assertUnprocessable();
        $this->assertDatabaseCount('beta_access_admissions',5);
        $this->assertDatabaseHas('beta_access_requests',['id'=>$row->id,'used_count'=>5,'status'=>'used','invite_hash'=>null]);
        foreach(User::where('role','user')->get() as $tester)$this->assertTrue(BetaAdmission::canSignIn($tester));
    }
    public function test_expired_and_closed_invitations_cannot_be_redeemed(): void
    {
        $this->enabled();$row=$this->requestAccess();
        $admin=User::factory()->create(['role'=>'admin','email_verified_at'=>now()]);
        $token=$this->invite($admin,$row);
        $row->update(['invite_expires_at'=>now()->subSecond()]);
        $this->register('tester@example.com',$token)->assertUnprocessable();
        $token=$this->invite($admin,$row);
        $this->actingAs($admin)->postJson('/api/admin/beta-requests/'.$row->id.'/decline')->assertOk();
        auth()->guard('web')->logout();auth()->forgetGuards();auth()->shouldUse('web');
        $this->register('tester@example.com',$token)->assertUnprocessable();
    }
    public function test_login_and_api_deny_unapproved_existing_accounts_but_allow_admin_and_allowlisted(): void
    {
        $this->enabled();
        $unapproved=User::factory()->create(['role'=>'user','email_verified_at'=>now()]);
        $this->postJson('/login',['email'=>$unapproved->email,'password'=>'password'])->assertUnprocessable();
        $this->assertGuest();
        $this->actingAs($unapproved)->getJson('/api/user')->assertForbidden();
        auth()->guard('web')->logout();auth()->forgetGuards();auth()->shouldUse('web');
        config(['app.beta_access_user_ids'=>(string)$unapproved->id]);
        $this->postJson('/login',['email'=>$unapproved->email,'password'=>'password'])->assertOk();
        $this->getJson('/api/user')->assertOk();
        auth()->guard('web')->logout();auth()->forgetGuards();auth()->shouldUse('web');
        $admin=User::factory()->create(['role'=>'admin','email_verified_at'=>now()]);
        $this->postJson('/login',['email'=>$admin->email,'password'=>'password'])->assertOk();
    }
    public function test_public_registration_remains_available_when_beta_mode_is_off(): void
    {
        Notification::fake();config(['app.beta_invite_only'=>false]);
        $this->getJson('/api/public/beta-access')->assertOk()->assertJsonPath('invite_only',false);
        $this->postJson('/api/public/beta-access',['name'=>'Tester','email'=>'tester@example.com','sample_data'=>true])->assertNotFound();
        $this->register('new@example.com')->assertNoContent();
    }
}
