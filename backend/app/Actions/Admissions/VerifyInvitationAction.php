<?php

namespace App\Actions\Admissions;

use App\Enums\AdmissionMethod;
use App\Enums\AdmissionOutcome;
use App\Enums\EventStatus;
use App\Enums\InvitationStatus;
use App\Models\AdmissionAttempt;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\User;

class VerifyInvitationAction
{
    /** @return array<string, mixed> */
    public function handle(User $officer, Event $event, string $token): array
    {
        $invitation = Invitation::query()
            ->with(['invitee', 'admission'])
            ->whereBelongsTo($event)
            ->where('token_hash', hash('sha256', $token))
            ->first();

        if (! $invitation) {
            $this->recordRejectedAttempt($officer, $event, null, 'invalid_token');

            return $this->invalid('invalid_token', 'This QR code is not valid for this event.');
        }

        if ($event->status !== EventStatus::Active) {
            $this->recordRejectedAttempt($officer, $event, $invitation, 'event_not_active');

            return $this->invalid('event_not_active', 'Admissions are not active for this event.');
        }

        if ($invitation->status !== InvitationStatus::Active) {
            $this->recordRejectedAttempt($officer, $event, $invitation, 'cancelled');

            return $this->invalid('cancelled', 'This invitation has been cancelled.', $invitation);
        }

        return $this->invitationPayload($invitation);
    }

    /** @return array<string, mixed> */
    public function invitationPayload(Invitation $invitation): array
    {
        return [
            'valid' => true,
            'reason' => null,
            'message' => $invitation->admission ? 'This guest has already been admitted.' : 'Invitation verified.',
            'invitation_id' => $invitation->id,
            'reference' => $invitation->reference,
            'guest_name' => $invitation->invitee->full_name,
            'category' => $invitation->invitee->category,
            'table_number' => $invitation->invitee->table_number,
            'admitted' => $invitation->admission !== null,
            'admitted_at' => $invitation->admission?->admitted_at?->toIso8601String(),
            'presence_status' => $invitation->admission?->presence_status,
            'admission_allowance' => 1 + $invitation->invitee->additional_guests,
        ];
    }

    public function recordRejectedAttempt(
        User $officer,
        Event $event,
        ?Invitation $invitation,
        string $reason,
        ?string $entrance = null,
        AdmissionMethod $method = AdmissionMethod::Qr,
    ): void {
        AdmissionAttempt::query()->create([
            'event_id' => $event->id,
            'invitation_id' => $invitation?->id,
            'officer_id' => $officer->id,
            'method' => $method,
            'outcome' => AdmissionOutcome::Rejected,
            'reason' => $reason,
            'entrance' => $entrance,
            'attempted_at' => now(),
        ]);
    }

    /** @return array<string, mixed> */
    private function invalid(string $reason, string $message, ?Invitation $invitation = null): array
    {
        return [
            'valid' => false,
            'reason' => $reason,
            'message' => $message,
            'invitation_id' => $invitation?->id,
            'reference' => $invitation?->reference,
            'guest_name' => $invitation?->invitee?->full_name,
            'category' => $invitation?->invitee?->category,
            'table_number' => $invitation?->invitee?->table_number,
            'admitted' => false,
            'admitted_at' => null,
            'admission_allowance' => $invitation ? 1 + $invitation->invitee->additional_guests : null,
            'presence_status' => $invitation?->admission?->presence_status,
        ];
    }
}
