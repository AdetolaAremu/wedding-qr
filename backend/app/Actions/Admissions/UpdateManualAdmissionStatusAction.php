<?php

namespace App\Actions\Admissions;

use App\Enums\AdmissionMethod;
use App\Enums\AdmissionOutcome;
use App\Models\AdmissionAttempt;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\User;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Validation\ValidationException;

class UpdateManualAdmissionStatusAction
{
    public function __construct(private readonly RecordGuestMovementAction $recordMovement) {}

    public function handle(User $officer, Event $event, int $invitationId, string $action, ?string $entrance): array
    {
        $invitation = Invitation::query()->with(['invitee', 'admission'])->whereBelongsTo($event)->findOrFail($invitationId);
        if ($action !== 'reject') {
            abort_unless($invitation->encrypted_token, 422, 'This invitation token must be regenerated first.');

            return $this->recordMovement->handle($officer, $event, Crypt::decryptString($invitation->encrypted_token), $action === 'step_out' ? 'out' : 'in', $entrance, AdmissionMethod::Manual);
        }

        if ($invitation->admission) {
            throw ValidationException::withMessages(['action' => ['An admitted guest cannot be rejected. Use stepped out or stepped back in.']]);
        }

        $entrance ??= $event->userAssignments()->where('user_id', $officer->id)->whereNull('revoked_at')->value('entrance');
        AdmissionAttempt::query()->create([
            'event_id' => $event->id, 'invitation_id' => $invitation->id, 'officer_id' => $officer->id,
            'method' => AdmissionMethod::Manual, 'outcome' => AdmissionOutcome::Rejected,
            'reason' => 'manually_rejected', 'entrance' => $entrance, 'attempted_at' => now(),
        ]);

        return ['guest_name' => $invitation->invitee->full_name, 'presence_status' => $invitation->admission?->presence_status, 'message' => 'Entry rejected and recorded.'];
    }
}
