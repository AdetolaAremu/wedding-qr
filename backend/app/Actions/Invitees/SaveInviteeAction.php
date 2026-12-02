<?php

namespace App\Actions\Invitees;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SaveInviteeAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    /** @param array<string, mixed> $attributes */
    public function create(User $actor, Event $event, array $attributes): Invitee
    {
        return DB::transaction(function () use ($actor, $event, $attributes): Invitee {
            $this->rejectDuplicate($event, $attributes, null);
            $invitee = Invitee::query()->create([
                ...Arr::only($attributes, ['full_name', 'phone', 'category', 'table_number']),
                'event_id' => $event->id,
                'status' => InviteeStatus::Active,
            ]);
            $this->recordAuditLog->handle($actor, 'invitee.created', $invitee, [], $event);

            return $invitee;
        }, attempts: 3);
    }

    /** @param array<string, mixed> $attributes */
    public function update(User $actor, Event $event, Invitee $invitee, array $attributes): Invitee
    {
        return DB::transaction(function () use ($actor, $event, $invitee, $attributes): Invitee {
            $candidate = [...$invitee->only(['full_name', 'phone', 'category', 'table_number']), ...$attributes];
            $this->rejectDuplicate($event, $candidate, $invitee->id);

            $invitee->fill(Arr::only($attributes, ['full_name', 'phone', 'category', 'table_number']));

            if (array_key_exists('status', $attributes)) {
                $status = $attributes['status'] instanceof InviteeStatus
                    ? $attributes['status']
                    : InviteeStatus::from($attributes['status']);
                $invitee->status = $status;
                $invitee->cancelled_at = $status === InviteeStatus::Cancelled ? now() : null;
            }

            $invitee->save();
            $action = $invitee->status === InviteeStatus::Cancelled ? 'invitee.cancelled' : 'invitee.updated';
            $this->recordAuditLog->handle($actor, $action, $invitee, [], $event);

            return $invitee;
        }, attempts: 3);
    }

    /** @param array<string, mixed> $attributes */
    private function rejectDuplicate(Event $event, array $attributes, ?int $exceptId): void
    {
        $query = $event->invitees()->where('status', InviteeStatus::Active);
        if ($exceptId) {
            $query->whereKeyNot($exceptId);
        }

        $nameDuplicate = isset($attributes['full_name'])
            ? (clone $query)->whereRaw('LOWER(full_name) = ?', [mb_strtolower(trim((string) $attributes['full_name']))])->exists()
            : false;
        $phone = trim((string) ($attributes['phone'] ?? ''));
        $phoneDuplicate = $phone !== ''
            ? (clone $query)->where('phone', $phone)->exists()
            : false;

        if ($nameDuplicate || $phoneDuplicate) {
            throw ValidationException::withMessages([
                $phoneDuplicate ? 'phone' : 'full_name' => ['This guest may already exist for the event.'],
            ]);
        }
    }
}
