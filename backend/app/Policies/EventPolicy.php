<?php

namespace App\Policies;

use App\Enums\EventRole;
use App\Enums\PlatformRole;
use App\Models\Event;
use App\Models\User;

class EventPolicy
{
    public function before(User $user, string $ability): ?bool
    {
        if ($user->platform_role !== PlatformRole::Administrator) {
            return null;
        }

        return in_array($ability, ['delete', 'restore', 'forceDelete'], true) ? null : true;
    }

    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Event $event): bool
    {
        return $user->eventAssignments()
            ->whereBelongsTo($event)
            ->whereNull('revoked_at')
            ->exists();
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, Event $event): bool
    {
        return $user->eventAssignments()
            ->whereBelongsTo($event)
            ->where('role', EventRole::Administrator)
            ->whereNull('revoked_at')
            ->exists();
    }

    public function delete(User $user, Event $event): bool
    {
        return false;
    }

    /**
     * Determine whether the user can restore the model.
     */
    public function restore(User $user, Event $event): bool
    {
        return false;
    }

    /**
     * Determine whether the user can permanently delete the model.
     */
    public function forceDelete(User $user, Event $event): bool
    {
        return false;
    }
}
