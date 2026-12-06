<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Admissions\RecordGuestMovementAction;
use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admissions\RecordMovementRequest;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class AdmissionMovementController extends Controller
{
    public function __invoke(RecordMovementRequest $request, Event $event, GetAuthenticatedUserAction $getUser, RecordGuestMovementAction $record): JsonResponse
    {
        Gate::authorize('view', $event);

        return response()->json(['data' => $record->handle(
            $getUser->handle($request), $event, $request->validated('token'),
            $request->validated('direction'), $request->validated('entrance'),
        )]);
    }
}
