<?php

namespace App\Actions\Invitees;

use App\Actions\Audit\RecordAuditLogAction;
use App\Models\Event;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class UpdateInviteeAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    /** @param array<string, mixed> $attributes */
    public function handle(User $actor, Event $event, Invitee $invitee, array $attributes): Invitee
    {
        return DB::transaction(function () use ($actor, $event, $invitee, $attributes): Invitee {
            $attributes = Arr::only($attributes, ['full_name', 'submitted_at', 'email', 'phone', 'attending', 'additional_guests', 'comments', 'invited_by', 'whose_guest', 'category', 'table_number']);
            $before = $invitee->only(array_keys($attributes));
            $invitee->update($attributes);
            $this->recordAuditLog->handle($actor, 'invitee.updated', $invitee, [
                'before' => $before,
                'after' => $invitee->only(array_keys($attributes)),
            ], $event);

            return $invitee->refresh()->load('invitation');
        }, attempts: 3);
    }
}
