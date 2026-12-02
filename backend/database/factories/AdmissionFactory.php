<?php

namespace Database\Factories;

use App\Enums\AdmissionMethod;
use App\Models\Admission;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Admission>
 */
class AdmissionFactory extends Factory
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
            'entrance' => 'Main gate',
            'admitted_at' => now(),
            'idempotency_key' => Str::uuid(),
        ];
    }
}
