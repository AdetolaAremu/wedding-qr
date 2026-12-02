<?php

namespace Database\Factories;

use App\Enums\InvitationStatus;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\Invitee;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Invitation>
 */
class InvitationFactory extends Factory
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
            'invitee_id' => Invitee::factory(),
            'reference' => Str::upper(Str::random(10)),
            'token_hash' => hash('sha256', Str::random(64)),
            'encrypted_token' => null,
            'status' => InvitationStatus::Active,
            'card_path' => null,
        ];
    }
}
