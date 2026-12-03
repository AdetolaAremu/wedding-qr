<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Invitations\GenerateInvitationAction;
use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Invitee;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class InviteeInvitationController extends Controller
{
    public function __invoke(
        Request $request,
        Event $event,
        Invitee $invitee,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        GenerateInvitationAction $generateInvitation,
    ): JsonResponse {
        Gate::authorize('update', $event);

        $result = $generateInvitation->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $invitee,
        );

        return response()->json(['data' => [
            'id' => $result['invitation']->id,
            'invitee_id' => $result['invitation']->invitee_id,
            'reference' => $result['invitation']->reference,
            'status' => $result['invitation']->status->value,
            'token' => $result['token'],
        ]], 201);
    }
}
