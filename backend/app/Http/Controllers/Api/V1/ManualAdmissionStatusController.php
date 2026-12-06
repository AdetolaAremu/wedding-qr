<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Admissions\UpdateManualAdmissionStatusAction;
use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admissions\ManualAdmissionStatusRequest;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ManualAdmissionStatusController extends Controller
{
    public function __invoke(ManualAdmissionStatusRequest $request, Event $event, GetAuthenticatedUserAction $getUser, UpdateManualAdmissionStatusAction $update): JsonResponse
    {
        Gate::authorize('view', $event);
        return response()->json(['data' => $update->handle($getUser->handle($request), $event, $request->integer('invitation_id'), $request->validated('action'), $request->validated('entrance'))]);
    }
}
