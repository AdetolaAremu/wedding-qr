<?php

namespace App\Actions\Officers;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\EventRole;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class RevokeOfficerAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    public function handle(User $actor, Event $event, int $assignmentId): EventUser
    {
        return DB::transaction(function () use ($actor, $event, $assignmentId): EventUser {
            $assignment = EventUser::query()
                ->whereBelongsTo($event)
                ->where('role', EventRole::AccessOfficer)
                ->with('user')
                ->findOrFail($assignmentId);

            if (! $assignment->revoked_at) {
                $assignment->update(['revoked_at' => now()]);
                $this->recordAuditLog->handle($actor, 'officer.revoked', $assignment, [], $event);
            }

            return $assignment->refresh()->load('user');
        }, attempts: 3);
    }
}
