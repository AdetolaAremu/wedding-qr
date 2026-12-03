<?php

namespace App\Actions\Invitees;

use App\Models\Event;
use App\Models\Invitee;

class FindEventInviteeAction
{
    public function handle(Event $event, int $inviteeId): Invitee
    {
        return $event->invitees()->with('invitation')->findOrFail($inviteeId);
    }
}
