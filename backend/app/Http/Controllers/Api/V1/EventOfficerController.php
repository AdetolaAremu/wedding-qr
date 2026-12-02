<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Officers\AssignOfficerAction;
use App\Actions\Officers\ListEventOfficersAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Officers\AssignOfficerRequest;
use App\Http\Resources\OfficerAssignmentResource;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class EventOfficerController extends Controller
{
    public function index(Event $event, ListEventOfficersAction $listOfficers): AnonymousResourceCollection
    {
        Gate::authorize('update', $event);

        return OfficerAssignmentResource::collection($listOfficers->handle($event));
    }

    public function store(
        AssignOfficerRequest $request,
        Event $event,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        AssignOfficerAction $assignOfficer,
    ): JsonResponse {
        $assignment = $assignOfficer->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $request->validated(),
        );

        return (new OfficerAssignmentResource($assignment))->response()->setStatusCode(201);
    }
}
