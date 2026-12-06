<?php

namespace Tests\Feature;

use App\Enums\EventStatus;
use App\Enums\InvitationStatus;
use App\Models\Admission;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\Invitation;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdmissionWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_officer_can_verify_and_admit_a_guest_once(): void
    {
        [$officer, $event, $invitation, $token] = $this->admissionFixture();
        $invitation->invitee->update(['additional_guests' => 2]);

        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/admissions/verify", ['token' => $token])
            ->assertOk()
            ->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.guest_name', $invitation->invitee->full_name)
            ->assertJsonPath('data.admission_allowance', 3)
            ->assertJsonPath('data.admitted', false);

        $idempotencyKey = (string) Str::uuid();
        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/admissions", [
                'token' => $token,
                'idempotency_key' => $idempotencyKey,
            ])
            ->assertOk()
            ->assertJsonPath('data.admitted', true)
            ->assertJsonPath('data.party_size', 3)
            ->assertJsonPath('data.idempotent', false);

        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/admissions", [
                'token' => $token,
                'idempotency_key' => $idempotencyKey,
            ])
            ->assertOk()
            ->assertJsonPath('data.admitted', true)
            ->assertJsonPath('data.idempotent', true);

        $this->assertDatabaseCount('admissions', 1);
        $this->assertDatabaseHas('admissions', [
            'invitation_id' => $invitation->id,
            'officer_id' => $officer->id,
            'entrance' => 'Main gate',
            'party_size' => 3,
        ]);
        $this->assertDatabaseHas('admission_attempts', [
            'invitation_id' => $invitation->id,
            'outcome' => 'admitted',
        ]);
    }

    public function test_second_admission_with_a_new_key_is_rejected(): void
    {
        [$officer, $event, $invitation, $token] = $this->admissionFixture();
        Admission::factory()->for($event)->for($invitation)->create();

        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/admissions", [
                'token' => $token,
                'idempotency_key' => (string) Str::uuid(),
            ])
            ->assertOk()
            ->assertJsonPath('data.admitted', false)
            ->assertJsonPath('data.reason', 'already_admitted');

        $this->assertDatabaseCount('admissions', 1);
        $this->assertDatabaseHas('admission_attempts', [
            'invitation_id' => $invitation->id,
            'outcome' => 'rejected',
            'reason' => 'already_admitted',
        ]);
    }

    public function test_invalid_and_cancelled_tokens_are_rejected_and_logged(): void
    {
        [$officer, $event, $invitation, $token] = $this->admissionFixture();
        $invitation->update(['status' => InvitationStatus::Cancelled]);

        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/admissions/verify", ['token' => 'not-a-real-token'])
            ->assertOk()
            ->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.reason', 'invalid_token');

        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/admissions/verify", ['token' => $token])
            ->assertOk()
            ->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.reason', 'cancelled');

        $this->assertDatabaseHas('admission_attempts', ['reason' => 'invalid_token']);
        $this->assertDatabaseHas('admission_attempts', ['reason' => 'cancelled']);
    }

    public function test_admitted_guest_can_step_out_and_back_in_with_history(): void
    {
        [$officer, $event, $invitation, $token] = $this->admissionFixture();
        $this->actingAs($officer)->postJson("/api/v1/events/{$event->id}/admissions", [
            'token' => $token, 'idempotency_key' => (string) Str::uuid(),
        ])->assertOk();

        $this->actingAs($officer)->postJson("/api/v1/events/{$event->id}/admissions/movement", [
            'token' => $token, 'direction' => 'out',
        ])->assertOk()->assertJsonPath('data.presence_status', 'outside');

        $this->actingAs($officer)->postJson("/api/v1/events/{$event->id}/admissions/verify", ['token' => $token])
            ->assertOk()->assertJsonPath('data.presence_status', 'outside');

        $this->actingAs($officer)->postJson("/api/v1/events/{$event->id}/admissions/movement", [
            'token' => $token, 'direction' => 'in',
        ])->assertOk()->assertJsonPath('data.presence_status', 'inside');

        $this->assertDatabaseHas('admission_attempts', ['invitation_id' => $invitation->id, 'outcome' => 'stepped_out']);
        $this->assertDatabaseHas('admission_attempts', ['invitation_id' => $invitation->id, 'outcome' => 'stepped_in']);
    }

    /** @return array{User, Event, Invitation, string} */
    private function admissionFixture(): array
    {
        $officer = User::factory()->create();
        $event = Event::factory()->create(['status' => EventStatus::Active]);
        EventUser::factory()->for($officer)->for($event)->create(['entrance' => 'Main gate']);
        $invitee = Invitee::factory()->for($event)->create();
        $token = Str::random(64);
        $invitation = Invitation::factory()->for($event)->for($invitee)->create([
            'token_hash' => hash('sha256', $token),
            'status' => InvitationStatus::Active,
        ]);
        $invitation->setRelation('invitee', $invitee);

        return [$officer, $event, $invitation, $token];
    }
}
