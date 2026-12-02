<?php

namespace Database\Factories;

use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\Invitee;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Invitee>
 */
class InviteeFactory extends Factory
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
            'full_name' => fake()->name(),
            'phone' => fake()->optional()->e164PhoneNumber(),
            'category' => fake()->optional()->randomElement(['Family', 'Friend', 'VIP']),
            'table_number' => fake()->optional()->numberBetween(1, 100),
            'status' => InviteeStatus::Active,
            'cancelled_at' => null,
        ];
    }
}
