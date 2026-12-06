<?php

namespace App\Actions\Admissions;

use App\Enums\AdmissionMethod;
use App\Enums\AdmissionOutcome;
use App\Models\Admission;
use App\Models\AdmissionAttempt;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RecordGuestMovementAction
{
    public function handle(User $officer, Event $event, string $token, string $direction, ?string $entrance, AdmissionMethod $method = AdmissionMethod::Qr): array
    {
        return DB::transaction(function () use ($officer, $event, $token, $direction, $entrance, $method): array {
            $invitation = Invitation::query()->with('invitee')->whereBelongsTo($event)
                ->where('token_hash', hash('sha256', $token))->firstOrFail();
            $admission = Admission::query()->whereBelongsTo($invitation)->lockForUpdate()->first();
            if (! $admission) {
                throw ValidationException::withMessages(['movement' => ['This guest has not been admitted yet.']]);
            }

            $target = $direction === 'out' ? 'outside' : 'inside';
            if ($admission->presence_status === $target) {
                throw ValidationException::withMessages(['movement' => ["This guest is already {$target}."]]);
            }

            $entrance ??= $event->userAssignments()->where('user_id', $officer->id)->whereNull('revoked_at')->value('entrance');
            $outcome = $direction === 'out' ? AdmissionOutcome::SteppedOut : AdmissionOutcome::SteppedIn;
            $admission->update(['presence_status' => $target, 'last_movement_at' => now()]);
            AdmissionAttempt::query()->create([
                'event_id' => $event->id, 'invitation_id' => $invitation->id, 'officer_id' => $officer->id,
                'method' => $method, 'outcome' => $outcome, 'reason' => null,
                'entrance' => $entrance, 'attempted_at' => now(),
            ]);

            return [
                'guest_name' => $invitation->invitee->full_name,
                'table_number' => $invitation->invitee->table_number,
                'presence_status' => $target,
                'message' => $direction === 'out' ? 'Guest marked as stepped out.' : 'Guest marked as stepped back in.',
            ];
        }, attempts: 3);
    }
}
