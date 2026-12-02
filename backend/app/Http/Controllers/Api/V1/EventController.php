<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Events\CreateEventAction;
use App\Actions\Events\ListAccessibleEventsAction;
use App\Actions\Events\UpdateEventAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Events\StoreEventRequest;
use App\Http\Requests\Events\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class EventController extends Controller
{
    public function index(
        Request $request,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        ListAccessibleEventsAction $listEvents,
    ): AnonymousResourceCollection {
        Gate::authorize('viewAny', Event::class);

        return EventResource::collection(
            $listEvents->handle($getAuthenticatedUser->handle($request), $request->integer('per_page', 15)),
        );
    }

    public function store(
        StoreEventRequest $request,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        CreateEventAction $createEvent,
    ): JsonResponse {
        $event = $createEvent->handle($getAuthenticatedUser->handle($request), $request->validated());

        return (new EventResource($event))->response()->setStatusCode(201);
    }

    public function show(Event $event): EventResource
    {
        Gate::authorize('view', $event);

        return new EventResource($event);
    }

    public function update(
        UpdateEventRequest $request,
        Event $event,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        UpdateEventAction $updateEvent,
    ): EventResource {
        $event = $updateEvent->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $request->validated(),
        );

        return new EventResource($event);
    }
}
