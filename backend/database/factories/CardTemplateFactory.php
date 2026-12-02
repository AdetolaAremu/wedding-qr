<?php

namespace Database\Factories;

use App\Models\CardTemplate;
use App\Models\Event;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CardTemplate>
 */
class CardTemplateFactory extends Factory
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
            'background_path' => 'templates/'.fake()->uuid().'.png',
            'layout' => [
                'width' => 1080,
                'height' => 1350,
                'name' => ['x' => 540, 'y' => 800],
                'qr' => ['x' => 440, 'y' => 950, 'size' => 200],
            ],
            'version' => 1,
        ];
    }
}
