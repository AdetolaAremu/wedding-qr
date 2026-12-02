<?php

namespace App\Actions\Audit;

use App\Models\AuditLog;
use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class RecordAuditLogAction
{
    /**
     * @param  array<string, mixed>  $metadata
     */
    public function handle(
        User $actor,
        string $action,
        Model $entity,
        array $metadata = [],
        ?Event $event = null,
    ): AuditLog {
        return AuditLog::query()->create([
            'event_id' => $event?->id,
            'actor_id' => $actor->id,
            'action' => $action,
            'entity_type' => $entity::class,
            'entity_id' => $entity->getKey(),
            'metadata' => $metadata,
        ]);
    }
}
