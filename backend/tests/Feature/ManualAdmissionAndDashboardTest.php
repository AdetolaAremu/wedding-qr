<?php

namespace Tests\Feature;

use App\Enums\AdmissionMethod;
use App\Enums\AdmissionOutcome;
use App\Enums\EventStatus;
use App\Models\AdmissionAttempt;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\Invitation;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;
use Tests\TestCase;

class ManualAdmissionAndDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_officer_can_search_for_and_manually_admit_a_guest(): void
    {
        [$officer, $event, $invitation] = $this->fixture();

        $this->actingAs($officer)
            ->getJson("/api/v1/events/{$event->id}/admissions/search?q=Ada")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.invitation_id', $invitation->id)
            ->assertJsonPath('data.0.admitted', false);

        $this->actingAs($officer)
            ->getJson("/api/v1/events/{$event->id}/admissions/search?q=08000000001")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.invitation_id', $invitation->id);

        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/admissions/manual", [
                'invitation_id' => $invitation->id,
                'idempotency_key' => (string) Str::uuid(),
            ])
            ->assertOk()
            ->assertJsonPath('data.admitted', true)
            ->assertJsonPath('data.guest_name', 'Ada Lovelace');

        $this->assertDatabaseHas('admissions', [
            'invitation_id' => $invitation->id,
            'method' => AdmissionMethod::Manual->value,
        ]);
        $this->assertDatabaseHas('admission_attempts', [
            'invitation_id' => $invitation->id,
            'method' => AdmissionMethod::Manual->value,
            'outcome' => AdmissionOutcome::Admitted->value,
        ]);
    }

    public function test_dashboard_returns_totals_and_recent_admissions(): void
    {
        [$officer, $event, $invitation] = $this->fixture();
        $admission = $event->admissions()->create([
            'invitation_id' => $invitation->id,
            'officer_id' => $officer->id,
            'method' => AdmissionMethod::Manual,
            'entrance' => 'Main gate',
            'admitted_at' => now(),
            'idempotency_key' => Str::uuid(),
        ]);
        AdmissionAttempt::factory()->for($event)->for($invitation)->create([
            'officer_id' => $officer->id,
            'outcome' => AdmissionOutcome::Rejected,
            'reason' => 'already_admitted',
        ]);

        $this->actingAs($officer)
            ->getJson("/api/v1/events/{$event->id}/admissions/dashboard")
            ->assertOk()
            ->assertJsonPath('data.summary.active_guests', 1)
            ->assertJsonPath('data.summary.invitations_issued', 1)
            ->assertJsonPath('data.summary.admitted', 1)
            ->assertJsonPath('data.summary.remaining', 0)
            ->assertJsonPath('data.summary.rejected_attempts', 1)
            ->assertJsonPath('data.recent_admissions.0.id', $admission->id)
            ->assertJsonPath('data.recent_admissions.0.guest_name', 'Ada Lovelace');
    }

    /** @return array{User, Event, Invitation} */
    private function fixture(): array
    {
        $officer = User::factory()->create(['name' => 'Gate Officer']);
        $event = Event::factory()->create(['status' => EventStatus::Active]);
        EventUser::factory()->for($officer)->for($event)->create(['entrance' => 'Main gate']);
        $invitee = Invitee::factory()->for($event)->create([
            'full_name' => 'Ada Lovelace',
            'phone' => '+2348000000001',
        ]);
        $token = Str::random(64);
        $invitation = Invitation::factory()->for($event)->for($invitee)->create([
            'reference' => 'WQ-ADA001',
            'token_hash' => hash('sha256', $token),
            'encrypted_token' => Crypt::encryptString($token),
        ]);

        return [$officer, $event, $invitation];
    }
}
