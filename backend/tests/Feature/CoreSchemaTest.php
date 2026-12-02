<?php

namespace Tests\Feature;

use App\Enums\EventRole;
use App\Enums\EventStatus;
use App\Enums\PlatformRole;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CoreSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_core_models_persist_with_enum_casts_and_relationships(): void
    {
        $administrator = User::factory()->platformAdministrator()->create();
        $event = Event::factory()->active()->create();
        $assignment = EventUser::factory()
            ->administrator()
            ->for($event)
            ->for($administrator)
            ->create();

        $this->assertSame(PlatformRole::Administrator, $administrator->platform_role);
        $this->assertSame(EventStatus::Active, $event->status);
        $this->assertSame(EventRole::Administrator, $assignment->role);
        $this->assertTrue($event->users->contains($administrator));
        $this->assertTrue($administrator->events->contains($event));
    }

    public function test_a_user_can_only_have_one_assignment_per_event(): void
    {
        $assignment = EventUser::factory()->create();

        $this->expectException(UniqueConstraintViolationException::class);

        EventUser::factory()
            ->for($assignment->event)
            ->for($assignment->user)
            ->create();
    }

    public function test_database_seeder_creates_an_administered_event(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertDatabaseHas('users', [
            'email' => 'admin@example.com',
            'platform_role' => PlatformRole::Administrator->value,
        ]);
        $this->assertDatabaseCount('events', 1);
        $this->assertDatabaseHas('event_users', [
            'role' => EventRole::Administrator->value,
        ]);
    }
}
