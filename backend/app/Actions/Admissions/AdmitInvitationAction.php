<?php

namespace App\Actions\Admissions;

use App\Enums\AdmissionMethod;
use App\Enums\AdmissionOutcome;
use App\Enums\EventStatus;
use App\Enums\InvitationStatus;
use App\Models\Admission;
use App\Models\AdmissionAttempt;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class AdmitInvitationAction
{
    public function __construct(private readonly VerifyInvitationAction $verifyInvitation) {}

    /** @return array<string, mixed> */
    public function handle(
        User $officer,
        Event $event,
        string $token,
        string $idempotencyKey,
        ?string $entrance,
        AdmissionMethod $method = AdmissionMethod::Qr,
    ): array {
        $entrance ??= $event->userAssignments()
            ->where('user_id', $officer->id)
            ->whereNull('revoked_at')
            ->value('entrance');

        return DB::transaction(function () use ($officer, $event, $token, $idempotencyKey, $entrance, $method): array {
            $invitation = Invitation::query()
                ->with('invitee')
                ->whereBelongsTo($event)
                ->where('token_hash', hash('sha256', $token))
                ->lockForUpdate()
                ->first();

            $previous = Admission::query()
                ->whereBelongsTo($event)
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($previous) {
                if ($invitation && $previous->invitation_id === $invitation->id) {
                    return $this->admittedPayload($previous, $invitation, true);
                }

                $this->verifyInvitation->recordRejectedAttempt($officer, $event, $invitation, 'idempotency_conflict', $entrance, $method);

                return $this->rejected('idempotency_conflict', 'This admission request key has already been used.');
            }

            if (! $invitation) {
                $this->verifyInvitation->recordRejectedAttempt($officer, $event, null, 'invalid_token', $entrance, $method);

                return $this->rejected('invalid_token', 'This QR code is not valid for this event.');
            }

            if ($event->status !== EventStatus::Active) {
                $this->verifyInvitation->recordRejectedAttempt($officer, $event, $invitation, 'event_not_active', $entrance, $method);

                return $this->rejected('event_not_active', 'Admissions are not active for this event.', $invitation);
            }

            if ($invitation->status !== InvitationStatus::Active) {
                $this->verifyInvitation->recordRejectedAttempt($officer, $event, $invitation, 'cancelled', $entrance, $method);

                return $this->rejected('cancelled', 'This invitation has been cancelled.', $invitation);
            }

            $existing = Admission::query()->whereBelongsTo($invitation)->first();
            if ($existing) {
                $this->verifyInvitation->recordRejectedAttempt($officer, $event, $invitation, 'already_admitted', $entrance, $method);

                return $this->rejected('already_admitted', 'This guest has already been admitted.', $invitation, $existing);
            }

            $admission = Admission::query()->create([
                'event_id' => $event->id,
                'invitation_id' => $invitation->id,
                'officer_id' => $officer->id,
                'method' => $method,
                'party_size' => 1 + $invitation->invitee->additional_guests,
                'entrance' => $entrance,
                'admitted_at' => now(),
                'idempotency_key' => $idempotencyKey,
            ]);

            AdmissionAttempt::query()->create([
                'event_id' => $event->id,
                'invitation_id' => $invitation->id,
                'officer_id' => $officer->id,
                'method' => $method,
                'outcome' => AdmissionOutcome::Admitted,
                'reason' => null,
                'entrance' => $entrance,
                'attempted_at' => now(),
            ]);

            return $this->admittedPayload($admission, $invitation);
        }, attempts: 3);
    }

    /** @return array<string, mixed> */
    private function admittedPayload(Admission $admission, Invitation $invitation, bool $idempotent = false): array
    {
        return [
            'admitted' => true,
            'idempotent' => $idempotent,
            'reason' => null,
            'message' => $idempotent ? 'Admission already processed.' : 'Guest admitted successfully.',
            'invitation_id' => $invitation->id,
            'reference' => $invitation->reference,
            'guest_name' => $invitation->invitee->full_name,
            'category' => $invitation->invitee->category,
            'table_number' => $invitation->invitee->table_number,
            'party_size' => $admission->party_size,
            'admitted_at' => $admission->admitted_at->toIso8601String(),
            'presence_status' => $admission->presence_status,
        ];
    }

    /** @return array<string, mixed> */
    private function rejected(
        string $reason,
        string $message,
        ?Invitation $invitation = null,
        ?Admission $admission = null,
    ): array {
        return [
            'admitted' => false,
            'idempotent' => false,
            'reason' => $reason,
            'message' => $message,
            'invitation_id' => $invitation?->id,
            'reference' => $invitation?->reference,
            'guest_name' => $invitation?->invitee?->full_name,
            'category' => $invitation?->invitee?->category,
            'table_number' => $invitation?->invitee?->table_number,
            'party_size' => $admission?->party_size ?? ($invitation ? 1 + $invitation->invitee->additional_guests : 1),
            'admitted_at' => $admission?->admitted_at?->toIso8601String(),
            'presence_status' => $admission?->presence_status,
        ];
    }
}
