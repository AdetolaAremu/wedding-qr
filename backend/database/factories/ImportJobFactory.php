<?php

namespace Database\Factories;

use App\Enums\ImportJobStatus;
use App\Models\Event;
use App\Models\ImportJob;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ImportJob>
 */
class ImportJobFactory extends Factory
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
            'file_path' => 'imports/'.fake()->uuid().'.xlsx',
            'original_filename' => 'guests.xlsx',
            'status' => ImportJobStatus::Uploaded,
            'summary' => null,
            'confirmed_at' => null,
            'completed_at' => null,
        ];
    }
}
