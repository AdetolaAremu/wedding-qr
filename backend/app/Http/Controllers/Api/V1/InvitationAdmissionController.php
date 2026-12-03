<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Admissions\AdmitInvitationAction;
use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admissions\AdmitInvitationRequest;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class InvitationAdmissionController extends Controller
{
    public function __invoke(
        AdmitInvitationRequest $request,
        Event $event,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        AdmitInvitationAction $admitInvitation,
    ): JsonResponse {
        Gate::authorize('view', $event);

        return response()->json(['data' => $admitInvitation->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $request->validated('token'),
            $request->validated('idempotency_key'),
            $request->validated('entrance'),
        )]);
    }
}
