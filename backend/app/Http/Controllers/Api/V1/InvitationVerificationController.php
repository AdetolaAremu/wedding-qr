<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Admissions\VerifyInvitationAction;
use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admissions\VerifyInvitationRequest;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class InvitationVerificationController extends Controller
{
    public function __invoke(
        VerifyInvitationRequest $request,
        Event $event,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        VerifyInvitationAction $verifyInvitation,
    ): JsonResponse {
        Gate::authorize('view', $event);

        return response()->json(['data' => $verifyInvitation->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $request->validated('token'),
        )]);
    }
}
