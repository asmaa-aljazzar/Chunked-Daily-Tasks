<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class PasswordRecoveryFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_requests_do_not_disclose_registered_addresses_and_are_throttled(): void
    {
        Notification::fake();
        $user = User::factory()->create();
        $known = $this->postJson('/forgot-password', ['email' => $user->email])->assertOk()->json();
        $unknown = $this->postJson('/forgot-password', ['email' => 'unknown@example.com'])->assertOk()->json();
        $repeat = $this->postJson('/forgot-password', ['email' => $user->email])->assertOk()->json();
        $this->assertSame($known, $unknown);
        $this->assertSame($known, $repeat);
        Notification::assertSentToTimes($user, ResetPassword::class, 1);
        for ($i = 0; $i < 3; $i++) $this->postJson('/forgot-password', ['email' => 'unknown@example.com'])->assertOk();
        $this->postJson('/forgot-password', ['email' => 'unknown@example.com'])->assertTooManyRequests();
    }

    public function test_reset_url_preserves_plus_addresses_and_targets_the_frontend(): void
    {
        $user = User::factory()->create(['email' => 'a+test@example.com']);
        config(['app.frontend_url' => 'https://chunked.example/']);
        $mail = (new ResetPassword('abc123'))->toMail($user);
        $this->assertSame('https://chunked.example/password-reset/abc123?email=a%2Btest%40example.com', $mail->actionUrl);
    }

    public function test_valid_reset_revokes_existing_credentials_and_token_cannot_be_reused(): void
    {
        config(['session.driver' => 'database']);
        $user = User::factory()->create();
        $token = Password::createToken($user);
        $oldRemember = $user->remember_token;
        DB::table('sessions')->insert(['id' => 'previous-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
        $input = ['email' => $user->email, 'token' => $token, 'password' => 'new-secret-123', 'password_confirmation' => 'new-secret-123'];
        $this->postJson('/reset-password', $input)->assertOk();
        $this->assertTrue(Hash::check('new-secret-123', $user->fresh()->password));
        $this->assertNotSame($oldRemember, $user->fresh()->remember_token);
        $this->assertDatabaseMissing('sessions', ['id' => 'previous-session']);
        $this->postJson('/reset-password', $input)->assertUnprocessable();
    }

    public function test_invalid_expired_and_mismatched_resets_leave_password_unchanged(): void
    {
        $user = User::factory()->create();
        $old = $user->password;
        $token = Password::createToken($user);
        $input = ['email' => $user->email, 'token' => $token, 'password' => 'new-secret-123', 'password_confirmation' => 'different'];
        $this->postJson('/reset-password', $input)->assertUnprocessable()->assertJsonValidationErrors('password');
        $input['password_confirmation'] = $input['password'];
        DB::table('password_reset_tokens')->where('email', $user->email)->update(['created_at' => now()->subHours(2)]);
        $this->postJson('/reset-password', $input)->assertUnprocessable();
        $input['token'] = 'invalid';
        $this->postJson('/reset-password', $input)->assertUnprocessable();
        $this->assertSame($old, $user->fresh()->password);
    }
}
