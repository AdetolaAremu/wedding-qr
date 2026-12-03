<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Invitees\CreateInviteeAction;
use App\Actions\Invitees\FindEventInviteeAction;
use App\Actions\Invitees\ListEventInviteesAction;
use App\Actions\Invitees\UpdateInviteeAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Invitees\StoreInviteeRequest;
use App\Http\Requests\Invitees\UpdateInviteeRequest;
use App\Http\Resources\InviteeResource;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class EventInviteeController extends Controller
{
    public function index(
        Request $request,
        Event $event,
        ListEventInviteesAction $listInvitees,
    ): AnonymousResourceCollection {
        Gate::authorize('update', $event);

        return InviteeResource::collection($listInvitees->handle($event, $request->only([
            'search', 'status', 'category', 'table_number', 'per_page',
        ])));
    }

    public function store(
        StoreInviteeRequest $request,
        Event $event,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        CreateInviteeAction $createInvitee,
    ): JsonResponse {
        $invitee = $createInvitee->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $request->validated(),
        );

        return (new InviteeResource($invitee))->response()->setStatusCode(201);
    }

    public function show(
        Event $event,
        int $invitee,
        FindEventInviteeAction $findInvitee,
    ): InviteeResource {
        Gate::authorize('update', $event);

        return new InviteeResource($findInvitee->handle($event, $invitee));
    }

    public function update(
        UpdateInviteeRequest $request,
        Event $event,
        int $invitee,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        FindEventInviteeAction $findInvitee,
        UpdateInviteeAction $updateInvitee,
    ): InviteeResource {
        $invitee = $updateInvitee->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $findInvitee->handle($event, $invitee),
            $request->validated(),
        );

        return new InviteeResource($invitee);
    }
}
