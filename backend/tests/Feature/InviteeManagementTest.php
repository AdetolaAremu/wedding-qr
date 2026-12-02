<?php

namespace Tests\Feature;

use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InviteeManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_event_administrator_can_add_search_edit_and_cancel_guests(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/invitees", [
                'full_name' => 'Ada Lovelace',
                'phone' => '+2348000000001',
                'category' => 'Family',
                'table_number' => '12',
            ])
            ->assertCreated()
            ->assertJsonPath('data.full_name', 'Ada Lovelace');

        $invitee = Invitee::query()->whereBelongsTo($event)->firstOrFail();

        $this->actingAs($administrator)
            ->getJson("/api/v1/events/{$event->id}/invitees?q=Lov&status=active")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($administrator)
            ->patchJson("/api/v1/events/{$event->id}/invitees/{$invitee->id}", [
                'table_number' => '14',
            ])
            ->assertOk()
            ->assertJsonPath('data.table_number', '14');

        $this->actingAs($administrator)
            ->patchJson("/api/v1/events/{$event->id}/invitees/{$invitee->id}", [
                'status' => InviteeStatus::Cancelled->value,
            ])
            ->assertOk()
            ->assertJsonPath('data.status', InviteeStatus::Cancelled->value);
    }

    public function test_duplicate_guest_names_and_phone_numbers_are_rejected(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();
        Invitee::factory()->for($event)->create([
            'full_name' => 'Ada Lovelace',
            'phone' => '+2348000000001',
        ]);

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/invitees", [
                'full_name' => 'ada lovelace',
                'phone' => '+2348000000002',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['full_name']);

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/invitees", [
                'full_name' => 'Grace Hopper',
                'phone' => '+2348000000001',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['phone']);
    }

    public function test_access_is_scoped_to_the_event_and_administrator_role(): void
    {
        $officer = User::factory()->create();
        $event = Event::factory()->create();
        $otherEvent = Event::factory()->create();
        EventUser::factory()->for($officer)->for($event)->create();
        $otherInvitee = Invitee::factory()->for($otherEvent)->create();

        $this->actingAs($officer)
            ->getJson("/api/v1/events/{$event->id}/invitees")
            ->assertForbidden();

        $this->actingAs($officer)
            ->patchJson("/api/v1/events/{$event->id}/invitees/{$otherInvitee->id}", [
                'full_name' => 'Forbidden',
            ])
            ->assertForbidden();
    }
}
