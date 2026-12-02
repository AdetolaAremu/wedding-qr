<?php

namespace Database\Factories;

use App\Enums\AdmissionMethod;
use App\Enums\AdmissionOutcome;
use App\Models\AdmissionAttempt;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AdmissionAttempt>
 */
class AdmissionAttemptFactory extends Factory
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
            'invitation_id' => Invitation::factory(),
            'officer_id' => User::factory(),
            'method' => AdmissionMethod::Qr,
            'outcome' => AdmissionOutcome::Admitted,
            'reason' => null,
            'entrance' => 'Main gate',
            'attempted_at' => now(),
        ];
    }
}
