<?php

namespace App\Actions\Admissions;

use App\Enums\AdmissionMethod;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\User;
use Illuminate\Support\Facades\Crypt;

class AdmitGuestManuallyAction
{
    public function __construct(private readonly AdmitInvitationAction $admitInvitation) {}

    /** @return array<string, mixed> */
    public function handle(
        User $officer,
        Event $event,
        int $invitationId,
        string $idempotencyKey,
        ?string $entrance,
    ): array {
        $invitation = Invitation::query()
            ->whereBelongsTo($event)
            ->findOrFail($invitationId);

        abort_unless($invitation->encrypted_token, 422, 'This invitation token must be regenerated before manual admission.');

        return $this->admitInvitation->handle(
            $officer,
            $event,
            Crypt::decryptString($invitation->encrypted_token),
            $idempotencyKey,
            $entrance,
            AdmissionMethod::Manual,
        );
    }
}
