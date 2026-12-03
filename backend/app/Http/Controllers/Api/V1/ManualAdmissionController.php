<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Admissions\AdmitGuestManuallyAction;
use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admissions\ManualAdmissionRequest;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ManualAdmissionController extends Controller
{
    public function __invoke(ManualAdmissionRequest $request, Event $event, GetAuthenticatedUserAction $getUser, AdmitGuestManuallyAction $admitGuest): JsonResponse
    {
        Gate::authorize('view', $event);

        return response()->json(['data' => $admitGuest->handle(
            $getUser->handle($request),
            $event,
            $request->integer('invitation_id'),
            $request->validated('idempotency_key'),
            $request->validated('entrance'),
        )]);
    }
}
