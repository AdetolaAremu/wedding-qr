<?php

namespace App\Actions\Events;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\EventStatus;
use App\Models\Event;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class CreateEventAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(User $actor, array $attributes): Event
    {
        return DB::transaction(function () use ($actor, $attributes): Event {
            $event = Event::query()->create([
                ...$attributes,
                'status' => EventStatus::Draft,
            ]);

            $this->recordAuditLog->handle($actor, 'event.created', $event, event: $event);

            return $event;
        }, attempts: 3);
    }
}
