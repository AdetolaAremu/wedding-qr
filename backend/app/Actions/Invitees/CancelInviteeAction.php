<?php

namespace App\Actions\Invitees;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\InvitationStatus;
use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class CancelInviteeAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    public function handle(User $actor, Event $event, Invitee $invitee): Invitee
    {
        if ($invitee->status === InviteeStatus::Cancelled) {
            return $invitee->load('invitation');
        }

        return DB::transaction(function () use ($actor, $event, $invitee): Invitee {
            $invitee->update(['status' => InviteeStatus::Cancelled, 'cancelled_at' => now()]);
            $invitee->invitation?->update(['status' => InvitationStatus::Cancelled]);
            $this->recordAuditLog->handle($actor, 'invitee.cancelled', $invitee, [], $event);

            return $invitee->refresh()->load('invitation');
        }, attempts: 3);
    }
}
