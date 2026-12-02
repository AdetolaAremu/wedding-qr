<?php

namespace Database\Factories;

use App\Enums\EventRole;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EventUser>
 */
class EventUserFactory extends Factory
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
            'user_id' => User::factory(),
            'role' => EventRole::AccessOfficer,
            'entrance' => fake()->optional()->randomElement(['Main gate', 'VIP entrance']),
            'revoked_at' => null,
        ];
    }

    public function administrator(): static
    {
        return $this->state(fn (array $attributes): array => [
            'role' => EventRole::Administrator,
            'entrance' => null,
        ]);
    }

    public function revoked(): static
    {
        return $this->state(fn (array $attributes): array => [
            'revoked_at' => now(),
        ]);
    }
}
