<?php

namespace App\Actions\Invitations;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\InvitationStatus;
use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class GenerateInvitationAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    /** @return array{invitation: Invitation, token: string} */
    public function handle(User $actor, Event $event, Invitee $invitee): array
    {
        abort_unless($invitee->event_id === $event->id, 404);

        if ($invitee->status !== InviteeStatus::Active) {
            throw ValidationException::withMessages([
                'invitee' => ['A cancelled guest cannot receive an invitation.'],
            ]);
        }

        return DB::transaction(function () use ($actor, $event, $invitee): array {
            $existing = $invitee->invitation()->lockForUpdate()->first();

            if ($existing && $existing->encrypted_token) {
                return [
                    'invitation' => $existing,
                    'token' => Crypt::decryptString($existing->encrypted_token),
                ];
            }

            $token = $this->newQrToken();
            if ($existing) {
                $existing->update([
                    'token_hash' => hash('sha256', $token),
                    'encrypted_token' => Crypt::encryptString($token),
                ]);

                return ['invitation' => $existing->refresh(), 'token' => $token];
            }

            $invitation = Invitation::query()->create([
                'event_id' => $event->id,
                'invitee_id' => $invitee->id,
                'reference' => $this->uniqueReference($event),
                'token_hash' => hash('sha256', $token),
                'encrypted_token' => Crypt::encryptString($token),
                'status' => InvitationStatus::Active,
            ]);

            $this->recordAuditLog->handle($actor, 'invitation.generated', $invitation, [
                'invitee_id' => $invitee->id,
                'reference' => $invitation->reference,
            ], $event);

            return ['invitation' => $invitation, 'token' => $token];
        }, attempts: 3);
    }

    private function uniqueReference(Event $event): string
    {
        do {
            $reference = 'WQ-'.Str::upper(Str::random(10));
        } while ($event->invitations()->where('reference', $reference)->exists());

        return $reference;
    }

    private function newQrToken(): string
    {
        return strtoupper(bin2hex(random_bytes(16)));
    }
}
