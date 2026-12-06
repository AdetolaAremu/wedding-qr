<?php

namespace Tests\Feature;

use App\Enums\InvitationStatus;
use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\Invitation;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InviteeManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_event_administrator_can_create_and_update_an_invitee(): void
    {
        [$administrator, $event] = $this->administratorAndEvent();

        $response = $this->actingAs($administrator)->postJson("/api/v1/events/{$event->id}/invitees", [
            'full_name' => 'Ada Lovelace',
            'phone' => '+2348000000001',
            'invited_by' => "Groom's Family",
            'category' => 'Family',
            'table_number' => '12',
        ])->assertCreated()->assertJsonPath('data.status', InviteeStatus::Active->value);

        $inviteeId = $response->json('data.id');
        $this->actingAs($administrator)
            ->patchJson("/api/v1/events/{$event->id}/invitees/{$inviteeId}", ['table_number' => '14'])
            ->assertOk()->assertJsonPath('data.table_number', '14');

        $this->assertDatabaseHas('audit_logs', ['action' => 'invitee.created']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'invitee.updated']);
    }

    public function test_identical_names_are_allowed_for_different_people(): void
    {
        [$administrator, $event] = $this->administratorAndEvent();
        Invitee::factory()->for($event)->create(['full_name' => 'John Smith']);

        $this->actingAs($administrator)->postJson("/api/v1/events/{$event->id}/invitees", [
            'full_name' => 'John Smith',
            'phone' => '+2348000000002',
            'invited_by' => "Bride's Family",
        ])->assertCreated();

        $this->assertSame(2, $event->invitees()->where('full_name', 'John Smith')->count());
    }

    public function test_invitees_can_be_searched_by_name_phone_or_reference_and_filtered(): void
    {
        [$administrator, $event] = $this->administratorAndEvent();
        $invitee = Invitee::factory()->for($event)->create([
            'full_name' => 'Grace Hopper',
            'phone' => '+2348111111111',
            'category' => 'VIP',
            'table_number' => 'A1',
        ]);
        Invitation::factory()->for($event)->for($invitee)->create(['reference' => 'WED-ABC123']);
        Invitee::factory()->for($event)->create(['full_name' => 'Another Guest']);

        foreach (['Grace', '08111111111', '811111', 'abc123'] as $search) {
            $this->actingAs($administrator)
                ->getJson("/api/v1/events/{$event->id}/invitees?search={$search}&category=VIP&table_number=A1")
                ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $invitee->id);
        }
    }

    public function test_cancelling_an_invitee_also_invalidates_the_invitation_and_is_idempotent(): void
    {
        [$administrator, $event] = $this->administratorAndEvent();
        $invitee = Invitee::factory()->for($event)->create();
        $invitation = Invitation::factory()->for($event)->for($invitee)->create();
        $url = "/api/v1/events/{$event->id}/invitees/{$invitee->id}/cancellation";

        $this->actingAs($administrator)->postJson($url)
            ->assertOk()->assertJsonPath('data.status', InviteeStatus::Cancelled->value)
            ->assertJsonPath('data.invitation.status', InvitationStatus::Cancelled->value);
        $this->actingAs($administrator)->postJson($url)->assertOk();

        $this->assertNotNull($invitee->refresh()->cancelled_at);
        $this->assertSame(InvitationStatus::Cancelled, $invitation->refresh()->status);
        $this->assertSame(1, $event->auditLogs()->where('action', 'invitee.cancelled')->count());
    }

    public function test_invitee_access_is_event_scoped_and_officers_cannot_manage_guests(): void
    {
        $platformAdministrator = User::factory()->platformAdministrator()->create();
        $event = Event::factory()->create();
        $otherInvitee = Invitee::factory()->create();
        $officer = User::factory()->create();
        EventUser::factory()->for($officer)->for($event)->create();

        $this->actingAs($platformAdministrator)
            ->getJson("/api/v1/events/{$event->id}/invitees/{$otherInvitee->id}")
            ->assertNotFound();
        $this->actingAs($officer)
            ->getJson("/api/v1/events/{$event->id}/invitees")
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
