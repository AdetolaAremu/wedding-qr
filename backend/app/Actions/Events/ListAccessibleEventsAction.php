<?php

namespace App\Actions\Events;

use App\Enums\PlatformRole;
use App\Models\Event;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class ListAccessibleEventsAction
{
    /** @return LengthAwarePaginator<int, Event> */
    public function handle(User $user, int $perPage = 15): LengthAwarePaginator
    {
        return Event::query()
            ->when(
                $user->platform_role !== PlatformRole::Administrator,
                fn ($query) => $query->whereHas(
                    'userAssignments',
                    fn ($assignmentQuery) => $assignmentQuery
                        ->whereBelongsTo($user)
                        ->whereNull('revoked_at'),
                ),
            )
            ->orderByDesc('starts_at')
            ->orderByDesc('id')
            ->paginate(min(max($perPage, 1), 100));
    }
}
