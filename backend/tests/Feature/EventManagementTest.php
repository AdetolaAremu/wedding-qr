<?php

namespace Tests\Feature;

use App\Enums\EventStatus;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_list_events(): void
    {
        $this->getJson('/api/v1/events')->assertUnauthorized();
    }

    public function test_platform_administrator_can_create_an_event_and_audit_is_recorded(): void
    {
        $administrator = User::factory()->platformAdministrator()->create();

        $response = $this->actingAs($administrator)->postJson('/api/v1/events', $this->validPayload());

        $response
            ->assertCreated()
            ->assertJsonPath('data.name', 'A & T Wedding')
            ->assertJsonPath('data.status', EventStatus::Draft->value)
            ->assertJsonPath('data.permissions.update', true);
        $this->assertDatabaseHas('events', [
            'name' => 'A & T Wedding',
            'status' => EventStatus::Draft->value,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'actor_id' => $administrator->id,
            'action' => 'event.created',
        ]);
    }

    public function test_event_administrator_cannot_create_an_event(): void
    {
        $administrator = User::factory()->create();

        $this->actingAs($administrator)
            ->postJson('/api/v1/events', $this->validPayload())
            ->assertForbidden();
    }

    public function test_event_creation_validates_required_and_constrained_fields(): void
    {
        $administrator = User::factory()->platformAdministrator()->create();

        $this->actingAs($administrator)
            ->postJson('/api/v1/events', ['capacity' => 0, 'timezone' => 'Invalid/Zone'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'name',
                'couple_names',
                'starts_at',
                'timezone',
                'venue',
                'capacity',
            ]);
    }

    public function test_users_only_list_events_they_are_allowed_to_access(): void
    {
        $administrator = User::factory()->create();
        $assignedEvent = Event::factory()->create(['name' => 'Assigned wedding']);
        Event::factory()->create(['name' => 'Private wedding']);
        EventUser::factory()->administrator()->for($administrator)->for($assignedEvent)->create();

        $this->actingAs($administrator)
            ->getJson('/api/v1/events')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $assignedEvent->id);
    }

    public function test_platform_administrator_lists_every_event(): void
    {
        $administrator = User::factory()->platformAdministrator()->create();
        Event::factory()->count(3)->create();

        $this->actingAs($administrator)
            ->getJson('/api/v1/events')
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    public function test_event_administrator_can_update_event_details_but_not_status(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();

        $this->actingAs($administrator)
            ->patchJson("/api/v1/events/{$event->id}", [
                'name' => 'Updated wedding',
                'status' => EventStatus::Completed->value,
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Updated wedding')
            ->assertJsonPath('data.status', EventStatus::Draft->value);

        $this->assertDatabaseHas('audit_logs', [
            'event_id' => $event->id,
            'actor_id' => $administrator->id,
            'action' => 'event.updated',
        ]);
    }

    public function test_access_officer_cannot_update_or_transition_an_event(): void
    {
        $officer = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->for($officer)->for($event)->create();

        $this->actingAs($officer)
            ->patchJson("/api/v1/events/{$event->id}", ['name' => 'Forbidden'])
            ->assertForbidden();
        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/activation")
            ->assertForbidden();
    }

    public function test_event_lifecycle_follows_the_allowed_transitions(): void
    {
        $administrator = User::factory()->platformAdministrator()->create();
        $event = Event::factory()->create();

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/activation")
            ->assertOk()
            ->assertJsonPath('data.status', EventStatus::Active->value);
        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/completion")
            ->assertOk()
            ->assertJsonPath('data.status', EventStatus::Completed->value);
        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/cancellation")
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status']);

        $this->assertDatabaseCount('audit_logs', 2);
    }

    public function test_draft_event_can_be_cancelled_and_repeated_request_is_idempotent(): void
    {
        $administrator = User::factory()->platformAdministrator()->create();
        $event = Event::factory()->create();

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/cancellation")
            ->assertOk()
            ->assertJsonPath('data.status', EventStatus::Cancelled->value);
        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/cancellation")
            ->assertOk();

        $this->assertDatabaseCount('audit_logs', 1);
    }

    /** @return array<string, mixed> */
    private function validPayload(): array
    {
        return [
            'name' => 'A & T Wedding',
            'couple_names' => 'Ada & Tunde',
            'starts_at' => '2027-04-24T14:00:00+01:00',
            'timezone' => 'Africa/Lagos',
            'venue' => 'The Grand Hall, Lagos',
            'capacity' => 500,
        ];
    }
}
