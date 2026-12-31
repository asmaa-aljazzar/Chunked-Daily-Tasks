<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ContactMessageTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $changes = []): array
    {
        return array_replace(['name'=>'Tester', 'email'=>'tester@example.com', 'category'=>'bug', 'subject'=>'Calendar problem', 'message'=>'The calendar did not open.'], $changes);
    }

    public function test_guest_can_submit_but_cannot_read_feedback_inbox(): void
    {
        $this->postJson('/api/public/contact', $this->payload(['user_id'=>123, 'status'=>'resolved']))->assertCreated()
            ->assertExactJson(['message'=>'Your message has been received.']);
        $this->assertDatabaseHas('contact_messages', ['email'=>'tester@example.com', 'user_id'=>null, 'status'=>'new']);
        $this->getJson('/api/admin/feedback')->assertUnauthorized();
    }

    public function test_authenticated_sender_identity_is_not_supplied_by_client(): void
    {
        $user = User::factory()->create(['name'=>'Real Tester','email'=>'real@example.com']);
        $this->actingAs($user)->postJson('/api/public/contact', $this->payload())->assertCreated();
        $this->assertDatabaseHas('contact_messages', ['user_id'=>$user->id, 'name'=>'Real Tester', 'email'=>'real@example.com']);
        $this->getJson('/api/admin/feedback')->assertForbidden();
        $this->patchJson('/api/admin/feedback/1',['status'=>'resolved'])->assertForbidden();
    }

    public function test_admin_can_filter_and_review_but_not_modify_message(): void
    {
        $row = ContactMessage::create($this->payload(['status'=>'new']));
        $admin = User::factory()->create(['role'=>'admin']);
        $this->actingAs($admin)->getJson('/api/admin/feedback?status=new&category=bug&search=Calendar')
            ->assertOk()->assertJsonPath('data.0.subject','Calendar problem')->assertJsonPath('total',1)
            ->assertHeader('Cache-Control','no-store, private');
        $this->patchJson('/api/admin/feedback/'.$row->id,['status'=>'in_review','message'=>'changed'])
            ->assertOk()->assertJsonPath('status','in_review')->assertJsonPath('message','The calendar did not open.');
        $this->patchJson('/api/admin/feedback/'.$row->id,['status'=>'unknown'])->assertUnprocessable();
        $this->getJson('/api/admin/feedback?status=new')->assertOk()->assertJsonPath('total',0);
    }

    public function test_local_admin_can_review_feedback_without_email_but_hosted_admin_must_verify(): void
    {
        $admin = User::factory()->unverified()->create(['role'=>'admin']);
        $this->actingAs($admin)->getJson('/api/admin/feedback')->assertStatus(409);
        $this->app->instance('env', 'local');
        try {
            $this->getJson('/api/admin/feedback')->assertOk();
            $this->getJson('/api/admin/beta-requests')->assertOk();
            $this->assertNull($admin->fresh()->email_verified_at);
            $regular = User::factory()->unverified()->create();
            $this->actingAs($regular)->getJson('/api/admin/feedback')->assertForbidden();
        } finally {
            $this->app->instance('env', 'testing');
        }
    }

    public function test_public_page_loads_do_not_consume_contact_submission_quota(): void
    {
        config(['app.beta_invite_only'=>true]);
        for ($i=0;$i<8;$i++) $this->getJson('/api/public/beta-access')->assertOk();
        $this->postJson('/api/public/contact',$this->payload())->assertCreated();
        $this->postJson('/api/public/beta-access',['name'=>'Tester','email'=>'beta@example.com','sample_data'=>true])->assertAccepted();
        $this->assertDatabaseCount('contact_messages',1);
    }

    public function test_invalid_and_excessive_submissions_are_rejected(): void
    {
        $this->postJson('/api/public/contact',$this->payload(['email'=>'bad','message'=>'short','category'=>'invalid']))
            ->assertUnprocessable()->assertJsonValidationErrors(['email','message','category']);
        $this->assertDatabaseCount('contact_messages',0);
        for ($i=0;$i<4;$i++) $this->postJson('/api/public/contact',$this->payload())->assertCreated();
        $this->postJson('/api/public/contact',$this->payload())->assertTooManyRequests();
        $this->assertDatabaseCount('contact_messages',4);
    }
}
