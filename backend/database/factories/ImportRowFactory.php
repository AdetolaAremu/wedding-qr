<?php

namespace Database\Factories;

use App\Enums\ImportRowStatus;
use App\Models\ImportJob;
use App\Models\ImportRow;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ImportRow>
 */
class ImportRowFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'import_job_id' => ImportJob::factory(),
            'row_number' => fake()->unique()->numberBetween(2, 10000),
            'data' => ['full_name' => fake()->name()],
            'status' => ImportRowStatus::Valid,
            'errors' => null,
            'duplicate_of_invitee_id' => null,
        ];
    }
}
