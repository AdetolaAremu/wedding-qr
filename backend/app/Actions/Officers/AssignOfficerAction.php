<?php

namespace App\Actions\Officers;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\EventRole;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AssignOfficerAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    /** @param array{name?: string|null, email: string, password?: string|null, entrance?: string|null} $attributes */
    public function handle(User $actor, Event $event, array $attributes): EventUser
    {
        return DB::transaction(function () use ($actor, $event, $attributes): EventUser {
            $user = User::query()->where('email', $attributes['email'])->first();

            if (! $user) {
                if (empty($attributes['name']) || empty($attributes['password'])) {
                    throw ValidationException::withMessages([
                        'name' => ['Name and password are required for a new officer account.'],
                        'password' => ['Name and password are required for a new officer account.'],
                    ]);
                }

                $user = User::query()->create(Arr::only($attributes, ['name', 'email', 'password']));
            }

            $assignment = EventUser::query()
                ->whereBelongsTo($event)
                ->whereBelongsTo($user)
                ->first();

            if ($assignment && $assignment->role !== EventRole::AccessOfficer) {
                throw ValidationException::withMessages(['email' => ['This user already has an administrative role.']]);
            }

            if ($assignment && ! $assignment->revoked_at) {
                throw ValidationException::withMessages(['email' => ['This officer is already assigned to the event.']]);
            }

            $assignment ??= new EventUser(['event_id' => $event->id, 'user_id' => $user->id]);
            $assignment->fill([
                'role' => EventRole::AccessOfficer,
                'entrance' => $attributes['entrance'] ?? null,
                'revoked_at' => null,
            ])->save();

            $this->recordAuditLog->handle($actor, 'officer.assigned', $assignment, [
                'officer_id' => $user->id,
                'entrance' => $assignment->entrance,
            ], $event);

            return $assignment->load('user');
        }, attempts: 3);
    }
}
