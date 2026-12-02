<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\EventUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventPolicyTest extends TestCase
{
    use RefreshDatabase;

    public function test_platform_administrator_can_manage_every_event_but_cannot_delete_one(): void
    {
        $administrator = User::factory()->platformAdministrator()->create();
        $event = Event::factory()->create();

        $this->assertTrue($administrator->can('create', Event::class));
        $this->assertTrue($administrator->can('view', $event));
        $this->assertTrue($administrator->can('update', $event));
        $this->assertFalse($administrator->can('delete', $event));
    }

    public function test_event_administrator_can_view_and_update_their_event(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();

        $this->assertTrue($administrator->can('view', $event));
        $this->assertTrue($administrator->can('update', $event));
        $this->assertFalse($administrator->can('create', Event::class));
    }

    public function test_access_officer_can_view_but_cannot_update_their_event(): void
    {
        $officer = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->for($officer)->for($event)->create();

        $this->assertTrue($officer->can('view', $event));
        $this->assertFalse($officer->can('update', $event));
    }

    public function test_revoked_or_unassigned_user_cannot_access_an_event(): void
    {
        $revokedUser = User::factory()->create();
        $unassignedUser = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->revoked()->for($revokedUser)->for($event)->create();

        $this->assertFalse($revokedUser->can('view', $event));
        $this->assertFalse($revokedUser->can('update', $event));
        $this->assertFalse($unassignedUser->can('view', $event));
        $this->assertFalse($unassignedUser->can('update', $event));
    }
}
