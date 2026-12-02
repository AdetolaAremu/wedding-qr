<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Invitees\SaveInviteeAction;
use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Invitees\StoreInviteeRequest;
use App\Http\Requests\Invitees\UpdateInviteeRequest;
use App\Http\Resources\InviteeResource;
use App\Models\Event;
use App\Models\Invitee;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class EventInviteeController extends Controller
{
    public function index(Request $request, Event $event): AnonymousResourceCollection
    {
        Gate::authorize('update', $event);

        $invitees = $event->invitees()
            ->when($request->filled('q'), fn ($query) => $query->where(function ($query) use ($request) {
                $term = '%'.$request->string('q').'%';
                $query->where('full_name', 'like', $term)
                    ->orWhere('phone', 'like', $term)
                    ->orWhere('category', 'like', $term)
                    ->orWhere('table_number', 'like', $term);
            }))
            ->when($request->filled('status'), fn ($query) => $query->where('status', $request->string('status')))
            ->orderBy('full_name')
            ->paginate($request->integer('per_page', 25));

        return InviteeResource::collection($invitees);
    }

    public function store(
        StoreInviteeRequest $request,
        Event $event,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        SaveInviteeAction $saveInvitee,
    ): JsonResponse {
        $invitee = $saveInvitee->create(
            $getAuthenticatedUser->handle($request),
            $event,
            $request->validated(),
        );

        return (new InviteeResource($invitee))->response()->setStatusCode(201);
    }

    public function update(
        UpdateInviteeRequest $request,
        Event $event,
        Invitee $invitee,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        SaveInviteeAction $saveInvitee,
    ): InviteeResource {
        abort_unless($invitee->event_id === $event->id, 404);
        $invitee = $saveInvitee->update(
            $getAuthenticatedUser->handle($request),
            $event,
            $invitee,
            $request->validated(),
        );

        return new InviteeResource($invitee);
    }
}
