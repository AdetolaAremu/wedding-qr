<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\EventUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OfficerManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_event_administrator_can_create_and_assign_a_new_officer(): void
    {
        [$administrator, $event] = $this->administratorAndEvent();

        $this->actingAs($administrator)->postJson("/api/v1/events/{$event->id}/officers", [
            'name' => 'Gate Officer',
            'email' => 'officer@example.com',
            'password' => 'temporary-password',
            'entrance' => 'Main gate',
        ])->assertCreated()
            ->assertJsonPath('data.email', 'officer@example.com')
            ->assertJsonPath('data.entrance', 'Main gate')
            ->assertJsonPath('data.status', 'active');

        $this->assertDatabaseHas('audit_logs', ['action' => 'officer.assigned']);
    }

    public function test_existing_user_can_be_assigned_without_a_password(): void
    {
        [$administrator, $event] = $this->administratorAndEvent();
        $officer = User::factory()->create();

        $this->actingAs($administrator)->postJson("/api/v1/events/{$event->id}/officers", [
            'email' => $officer->email,
            'entrance' => 'VIP entrance',
        ])->assertCreated()->assertJsonPath('data.user_id', $officer->id);
    }

    public function test_new_officer_requires_name_and_temporary_password(): void
    {
        [$administrator, $event] = $this->administratorAndEvent();

        $this->actingAs($administrator)->postJson("/api/v1/events/{$event->id}/officers", [
            'email' => 'new@example.com',
        ])->assertUnprocessable()->assertJsonValidationErrors(['name', 'password']);
    }

    public function test_administrator_can_list_revoke_and_restore_officer_access(): void
    {
        [$administrator, $event] = $this->administratorAndEvent();
        $assignment = EventUser::factory()->for($event)->create();

        $this->actingAs($administrator)
            ->getJson("/api/v1/events/{$event->id}/officers")
            ->assertOk()->assertJsonCount(1, 'data');
        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/officers/{$assignment->id}/revocation")
            ->assertOk()->assertJsonPath('data.status', 'revoked');
        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/officers/{$assignment->id}/restoration")
            ->assertOk()->assertJsonPath('data.status', 'active');

        $this->assertDatabaseHas('audit_logs', ['action' => 'officer.revoked']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'officer.restored']);
    }

    public function test_access_officer_cannot_manage_officers(): void
    {
        $event = Event::factory()->create();
        $officerAssignment = EventUser::factory()->for($event)->create();

        $this->actingAs($officerAssignment->user)
            ->getJson("/api/v1/events/{$event->id}/officers")
            ->assertForbidden();
    }

    /** @return array{User, Event} */
    private function administratorAndEvent(): array
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();

        return [$administrator, $event];
    }
}
