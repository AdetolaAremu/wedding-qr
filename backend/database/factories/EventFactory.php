<?php

namespace Database\Factories;

use App\Enums\EventStatus;
use App\Models\Event;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->words(3, true),
            'couple_names' => fake()->firstName().' & '.fake()->firstName(),
            'starts_at' => fake()->dateTimeBetween('+1 month', '+1 year'),
            'timezone' => 'Africa/Lagos',
            'venue' => fake()->address(),
            'status' => EventStatus::Draft,
            'capacity' => fake()->optional()->numberBetween(50, 1000),
            'banner_path' => null,
        ];
    }

    public function active(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => EventStatus::Active,
        ]);
    }
}
