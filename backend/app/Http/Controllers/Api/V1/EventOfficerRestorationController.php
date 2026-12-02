<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Officers\RestoreOfficerAction;
use App\Http\Controllers\Controller;
use App\Http\Resources\OfficerAssignmentResource;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class EventOfficerRestorationController extends Controller
{
    public function __invoke(
        Request $request,
        Event $event,
        int $assignment,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        RestoreOfficerAction $restoreOfficer,
    ): OfficerAssignmentResource {
        Gate::authorize('update', $event);

        return new OfficerAssignmentResource($restoreOfficer->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $assignment,
        ));
    }
}
