<?php

namespace App\Actions\Invitees;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class CreateInviteeAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    /** @param array<string, mixed> $attributes */
    public function handle(User $actor, Event $event, array $attributes): Invitee
    {
        return DB::transaction(function () use ($actor, $event, $attributes): Invitee {
            $invitee = Invitee::query()->create([
                ...Arr::only($attributes, ['full_name', 'submitted_at', 'email', 'phone', 'attending', 'additional_guests', 'comments', 'invited_by', 'whose_guest', 'category', 'table_number']),
                'event_id' => $event->id,
                'status' => InviteeStatus::Active,
            ]);
            $this->recordAuditLog->handle($actor, 'invitee.created', $invitee, [], $event);

            return $invitee;
        }, attempts: 3);
    }
}
