<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Officers\RevokeOfficerAction;
use App\Http\Controllers\Controller;
use App\Http\Resources\OfficerAssignmentResource;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class EventOfficerRevocationController extends Controller
{
    public function __invoke(
        Request $request,
        Event $event,
        int $assignment,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        RevokeOfficerAction $revokeOfficer,
    ): OfficerAssignmentResource {
        Gate::authorize('update', $event);

        return new OfficerAssignmentResource($revokeOfficer->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $assignment,
        ));
    }
}
