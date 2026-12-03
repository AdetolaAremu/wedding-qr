<?php

namespace App\Actions\Generations;

use App\Models\Event;
use App\Models\Invitation;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RegenerateInvitationAction
{
    /** @return array{invitation: Invitation, token: string} */
    public function handle(Event $event, Invitation $invitation): array
    {
        abort_unless($invitation->event_id === $event->id, 404);
        if ($invitation->admission()->exists()) {
            throw ValidationException::withMessages(['invitation' => ['An admitted invitation cannot be regenerated.']]);
        }

        $token = Str::random(64);
        $invitation->update([
            'token_hash' => hash('sha256', $token),
            'encrypted_token' => Crypt::encryptString($token),
            'card_path' => null,
        ]);

        return ['invitation' => $invitation->refresh(), 'token' => $token];
    }
}
