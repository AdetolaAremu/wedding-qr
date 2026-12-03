<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Invitees\CancelInviteeAction;
use App\Actions\Invitees\FindEventInviteeAction;
use App\Http\Controllers\Controller;
use App\Http\Resources\InviteeResource;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class EventInviteeCancellationController extends Controller
{
    public function __invoke(
        Request $request,
        Event $event,
        int $invitee,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        FindEventInviteeAction $findInvitee,
        CancelInviteeAction $cancelInvitee,
    ): InviteeResource {
        Gate::authorize('update', $event);

        return new InviteeResource($cancelInvitee->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $findInvitee->handle($event, $invitee),
        ));
    }
}
