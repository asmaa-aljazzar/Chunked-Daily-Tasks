<?php

namespace Tests\Feature;

use App\Models\BetaAccessRequest;
use App\Models\FocusRoom;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\Support\CreatesStudyHost;
use Tests\TestCase;

class StudyRoomInviteTest extends TestCase
{
    use RefreshDatabase, CreatesStudyHost;

    private function room(int $limit = 2): array
    {
        $host = $this->paidHost();
        $room = $this->actingAs($host)->postJson('/api/focus-rooms', [
            'focus'=>25, 'short'=>5, 'long'=>15, 'interval'=>4, 'goal'=>4, 'autoStart'=>false, 'visibility'=>'private', 'member_limit'=>$limit,
        ])->assertCreated()->json();
        $this->signOut();
        return [$host, $room];
    }

    private function signOut(): void
    {
        auth()->guard('web')->logout(); auth()->forgetGuards(); auth()->shouldUse('web');
    }

    private function signup(string $email, array $extra = [])
    {
        return $this->postJson('/register', ['name'=>'Invite recipient','email'=>$email,'password'=>'password','password_confirmation'=>'password', ...$extra]);
    }

    private function verifyUrl(User $user): string
    {
        return URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id'=>$user->id,'hash'=>sha1($user->email)]);
    }

    public function test_room_state_exposes_the_canonical_share_hostname(): void
    {
        config(['app.frontend_url' => 'https://chunked.example']);
        [$host, $room] = $this->room();
        $this->actingAs($host)->getJson('/api/focus-rooms/'.$room['invite'])
            ->assertOk()->assertJsonPath('share_origin', 'https://chunked.example');
    }

    public function test_room_camera_frame_obeys_the_members_profile_decoration_and_hide_preference(): void
    {
        [$host, $room] = $this->room();
        $decoration = \App\Models\Decoration::create([
            'name'=>'Camera summer', 'motif'=>'summer','frame'=>'orbit',
            'primary_color'=>'#866431','secondary_color'=>'#74BFD0','is_active'=>true,'access_tier'=>'free',
        ]);
        $settings = $host->settings()->firstOrCreate([]);
        $settings->forceFill(['decoration_id'=>$decoration->id,'decoration_mode'=>'manual',
            'decoration_profile_enabled'=>true,'special_decoration_enabled'=>false])->save();
        $path = '/api/focus-rooms/'.$room['invite'];
        $this->actingAs($host)->getJson($path)->assertOk()
            ->assertJsonPath('members.0.decoration.motif','summer')
            ->assertJsonPath('members.0.decoration.frame','orbit')
            ->assertJsonPath('members.0.profile_special',null)
            ->assertJsonPath('members.0.profile_frame_motion','off');
        $settings->forceFill(['decoration_profile_enabled'=>false])->save();
        $this->getJson($path)->assertOk()->assertJsonPath('members.0.decoration',null)
            ->assertJsonPath('members.0.profile_special',null);
    }

    public function test_room_camera_special_profile_requires_ownership_and_respects_profile_visibility(): void
    {
        [$host, $room] = $this->room();
        $theme = \App\Models\Theme::where('special_key','daytime')->firstOrFail();
        $settings = $host->settings()->firstOrCreate([]);
        $settings->forceFill(['special_decoration_theme_id'=>$theme->id,'special_decoration_enabled'=>true,
            'decoration_profile_enabled'=>true])->save();
        $path = '/api/focus-rooms/'.$room['invite'];
        $this->actingAs($host)->getJson($path)->assertOk()->assertJsonPath('members.0.profile_special',null);
        \Illuminate\Support\Facades\DB::table('cosmetic_owned_items')->insert(['user_id'=>$host->id,'item_key'=>'theme:'.$theme->id,'created_at'=>now(),'updated_at'=>now()]);
        $this->getJson($path)->assertOk()->assertJsonPath('members.0.profile_special.theme.special_key','daytime');
        $settings->forceFill(['decoration_profile_enabled'=>false])->save();
        $this->getJson($path)->assertOk()->assertJsonPath('members.0.profile_special',null);
    }

    public function test_registration_verification_continues_into_room_without_code(): void
    {
        Notification::fake();
        [$host,$room] = $this->room();
        $path = '/api/focus-rooms/'.$room['invite'];
        $this->getJson($path.'/preview')->assertUnauthorized();
        $this->postJson($path.'/join')->assertUnauthorized();
        $this->signup('guest@example.test',['room_invite'=>$room['invite']])->assertNoContent();
        $user = User::whereEmail('guest@example.test')->firstOrFail();
        $this->assertSame($room['invite'],$user->pending_focus_invite);
        $this->assertArrayNotHasKey('pending_focus_invite',$user->toArray());
        $this->assertGuest();
        $this->get($this->verifyUrl($user))->assertRedirect(config('app.frontend_url').'/focus-room/'.$room['invite']);
        $this->assertAuthenticatedAs($user);
        $this->assertNull($user->fresh()->pending_focus_invite);
        $this->getJson($path.'/preview')->assertOk();
        $this->postJson($path.'/join')->assertOk()->assertJsonCount(2,'members');
        Notification::assertSentTo($user, VerifyEmail::class);
        // Replaying the same verified email link does not restart an invite flow.
        $this->get($this->verifyUrl($user))->assertRedirect(config('app.frontend_url').'/login?verified=1');
    }

    public function test_verification_on_another_device_has_a_safe_explicit_login_continuation(): void
    {
        Notification::fake();
        [$host,$room] = $this->room();
        $this->signup('other-device@example.test',['room_invite'=>$room['invite']])->assertNoContent();
        $user=User::whereEmail('other-device@example.test')->firstOrFail();
        $this->flushSession();
        $this->get($this->verifyUrl($user))->assertRedirect(config('app.frontend_url').'/login?verified=1#room='.$room['invite']);
        $this->assertGuest();
        $this->assertNull($user->fresh()->pending_focus_invite);
        $this->postJson('/login',['email'=>$user->email,'password'=>'password','room_invite'=>$room['invite']])->assertOk()->assertJsonMissingPath('pending_focus_invite');
        $this->postJson('/api/focus-rooms/'.$room['invite'].'/join')->assertOk()->assertJsonCount(2,'members');
    }

    public function test_private_beta_approval_remains_required_and_carries_room_even_if_registration_has_no_room_parameter(): void
    {
        Notification::fake();
        [$host,$room] = $this->room();
        config(['app.beta_invite_only'=>true,'app.beta_access_user_ids'=>(string)$host->id]);
        $this->signup('beta-guest@example.test',['room_invite'=>$room['invite']])->assertUnprocessable()->assertJsonValidationErrors('invite_token');
        $request=['name'=>'Tester','email'=>'beta-guest@example.test','sample_data'=>true,'room_invite'=>$room['invite']];
        $this->postJson('/api/public/beta-access',$request)->assertStatus(202);
        $this->postJson('/api/public/beta-access',[...$request,'room_invite'=>str_repeat('Z',40)])->assertStatus(202);
        $row=BetaAccessRequest::whereEmail('beta-guest@example.test')->firstOrFail();
        $this->assertSame($room['invite'],$row->focus_room_invite);
        $this->assertArrayNotHasKey('focus_room_invite',$row->toArray());
        $admin=User::factory()->create(['role'=>'admin']);
        $approved=$this->actingAs($admin)->postJson('/api/admin/beta-requests/'.$row->id.'/approve',['max_uses'=>1])->assertOk();
        parse_str(parse_url($approved->json('invite_url'), PHP_URL_FRAGMENT),$fragment);
        $this->assertSame($room['invite'],$fragment['room']);
        $this->signOut();
        $this->signup('beta-guest@example.test',['invite_token'=>$fragment['beta']])->assertNoContent();
        $user=User::whereEmail('beta-guest@example.test')->firstOrFail();
        $this->assertSame($room['invite'],$user->pending_focus_invite);
        $this->get($this->verifyUrl($user))->assertRedirect(config('app.frontend_url').'/focus-room/'.$room['invite']);
        $this->postJson('/api/focus-rooms/'.$room['invite'].'/join')->assertOk()->assertJsonCount(2,'members');
    }

    public function test_code_and_invite_share_capacity_and_expiry_checks_and_reject_tampering(): void
    {
        Notification::fake();
        [$host,$room] = $this->room();
        $token=$room['invite']; $endpoint='/api/focus-rooms/';
        $this->signup('invalid@example.test',['room_invite'=>'https://other.example/'])->assertUnprocessable()->assertJsonValidationErrors('room_invite');
        $guest=User::factory()->create(['role'=>'user']);
        $unverified=User::factory()->unverified()->create(['role'=>'user']);
        $this->actingAs($unverified)->postJson($endpoint.$token.'/join')->assertStatus(409);
        $this->assertDatabaseMissing('focus_room_memberships',['user_id'=>$unverified->id]);
        $this->actingAs($guest)->getJson($endpoint.str_repeat('Z',40).'/preview')->assertNotFound();
        $this->getJson($endpoint.$room['join_code'].'/preview')->assertOk()->assertJsonPath('invite',$token);
        $this->postJson($endpoint.$room['join_code'].'/join')->assertOk()->assertJsonCount(2,'members');
        $another=User::factory()->create(['role'=>'user']);
        $this->actingAs($another)->postJson($endpoint.$token.'/join')->assertConflict();
        $this->actingAs($host)->deleteJson($endpoint.$token)->assertNoContent();
        $this->actingAs($another)->postJson($endpoint.$token.'/join')->assertNotFound();
    }

    public function test_unverified_existing_account_can_resume_invite_only_after_proving_its_credentials(): void
    {
        Notification::fake();
        [$host,$room] = $this->room();
        $user=User::factory()->unverified()->create(['role'=>'user']);
        $this->postJson('/login',['email'=>$user->email,'password'=>'wrong','room_invite'=>$room['invite']])->assertUnprocessable();
        $this->assertNull($user->fresh()->pending_focus_invite);
        $this->postJson('/login',['email'=>$user->email,'password'=>'password','room_invite'=>$room['invite']])->assertUnprocessable();
        $this->assertSame($room['invite'],$user->fresh()->pending_focus_invite);
        $this->get($this->verifyUrl($user))->assertRedirect(config('app.frontend_url').'/login?verified=1#room='.$room['invite']);
    }
}
