<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\EventUser;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InvitationGenerationTest extends TestCase
{
    use RefreshDatabase;

    public function test_administrator_can_generate_an_idempotent_secure_invitation(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        $invitee = Invitee::factory()->for($event)->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();

        $first = $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/invitees/{$invitee->id}/invitation")
            ->assertCreated()
            ->assertJsonPath('data.invitee_id', $invitee->id);

        $token = $first->json('data.token');
        $this->assertIsString($token);
        $this->assertMatchesRegularExpression('/^[A-F0-9]{32}$/', $token);
        $this->assertDatabaseHas('invitations', [
            'invitee_id' => $invitee->id,
            'token_hash' => hash('sha256', $token),
        ]);
        $this->assertDatabaseMissing('invitations', ['token_hash' => $token]);

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/invitees/{$invitee->id}/invitation")
            ->assertCreated()
            ->assertJsonPath('data.token', $token);

        $this->assertDatabaseCount('invitations', 1);
    }

    public function test_officer_cannot_generate_an_invitation(): void
    {
        $officer = User::factory()->create();
        $event = Event::factory()->create();
        $invitee = Invitee::factory()->for($event)->create();
        EventUser::factory()->for($officer)->for($event)->create();

        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/invitees/{$invitee->id}/invitation")
            ->assertForbidden();
    }
}
