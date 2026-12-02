<?php

namespace App\Actions\Officers;

use App\Enums\EventRole;
use App\Models\Event;
use App\Models\EventUser;
use Illuminate\Database\Eloquent\Collection;

class ListEventOfficersAction
{
    /** @return Collection<int, EventUser> */
    public function handle(Event $event): Collection
    {
        return $event->userAssignments()
            ->where('role', EventRole::AccessOfficer)
            ->with('user')
            ->orderByRaw('revoked_at IS NOT NULL')
            ->latest()
            ->get();
    }
}
