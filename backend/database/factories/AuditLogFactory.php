<?php

namespace Database\Factories;

use App\Models\AuditLog;
use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AuditLog>
 */
class AuditLogFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'actor_id' => User::factory(),
            'action' => 'event.created',
            'entity_type' => Event::class,
            'entity_id' => null,
            'metadata' => [],
        ];
    }
}
