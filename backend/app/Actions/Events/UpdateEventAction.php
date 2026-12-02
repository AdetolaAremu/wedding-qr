<?php

namespace App\Actions\Events;

use App\Actions\Audit\RecordAuditLogAction;
use App\Models\Event;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class UpdateEventAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(User $actor, Event $event, array $attributes): Event
    {
        return DB::transaction(function () use ($actor, $event, $attributes): Event {
            $before = $event->only(array_keys($attributes));
            $event->update($attributes);

            $this->recordAuditLog->handle(
                $actor,
                'event.updated',
                $event,
                ['before' => $before, 'after' => $event->only(array_keys($attributes))],
                $event,
            );

            return $event->refresh();
        }, attempts: 3);
    }
}
