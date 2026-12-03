<?php

namespace App\Actions\Generations;

use App\Enums\GenerationJobStatus;
use App\Enums\GenerationType;
use App\Jobs\GenerateInvitationCardsJob;
use App\Models\Event;
use App\Models\GenerationJob;
use App\Models\User;

class StartCardGenerationAction
{
    /** @param array<int, int> $inviteeIds */
    public function handle(User $actor, Event $event, array $inviteeIds = []): GenerationJob
    {
        $query = $event->invitees()->where('status', 'active');
        if ($inviteeIds !== []) {
            $query->whereKey($inviteeIds);
        }

        $ids = $query->pluck('id')->all();
        $job = GenerationJob::query()->create([
            'event_id' => $event->id,
            'created_by' => $actor->id,
            'type' => GenerationType::CardsZip,
            'status' => GenerationJobStatus::Pending,
            'total' => count($ids),
        ]);

        GenerateInvitationCardsJob::dispatch($job->id, $ids);

        return $job;
    }
}
