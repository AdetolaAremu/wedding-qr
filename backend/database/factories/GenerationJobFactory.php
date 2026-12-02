<?php

namespace Database\Factories;

use App\Enums\GenerationJobStatus;
use App\Enums\GenerationType;
use App\Models\Event;
use App\Models\GenerationJob;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<GenerationJob>
 */
class GenerationJobFactory extends Factory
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
            'created_by' => User::factory(),
            'type' => GenerationType::CardsZip,
            'status' => GenerationJobStatus::Pending,
            'total' => 0,
            'completed' => 0,
            'failed' => 0,
            'output_path' => null,
            'failure_details' => null,
            'completed_at' => null,
        ];
    }
}
