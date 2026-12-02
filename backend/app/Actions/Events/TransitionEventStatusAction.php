<?php

namespace App\Actions\Events;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\EventStatus;
use App\Models\Event;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TransitionEventStatusAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    public function handle(User $actor, Event $event, EventStatus $target): Event
    {
        if ($event->status === $target) {
            return $event;
        }

        $allowedFrom = match ($target) {
            EventStatus::Active => [EventStatus::Draft],
            EventStatus::Completed => [EventStatus::Active],
            EventStatus::Cancelled => [EventStatus::Draft, EventStatus::Active],
            EventStatus::Draft => [],
        };

        if (! in_array($event->status, $allowedFrom, true)) {
            throw ValidationException::withMessages([
                'status' => ["A {$event->status->value} event cannot transition to {$target->value}."],
            ]);
        }

        return DB::transaction(function () use ($actor, $event, $target): Event {
            $previousStatus = $event->status;
            $event->update(['status' => $target]);

            $this->recordAuditLog->handle(
                $actor,
                'event.status_changed',
                $event,
                ['from' => $previousStatus->value, 'to' => $target->value],
                $event,
            );

            return $event->refresh();
        }, attempts: 3);
    }
}
