<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Events\TransitionEventStatusAction;
use App\Enums\EventStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class EventCancellationController extends Controller
{
    public function __invoke(
        Request $request,
        Event $event,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        TransitionEventStatusAction $transitionStatus,
    ): EventResource {
        Gate::authorize('update', $event);

        return new EventResource($transitionStatus->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            EventStatus::Cancelled,
        ));
    }
}
