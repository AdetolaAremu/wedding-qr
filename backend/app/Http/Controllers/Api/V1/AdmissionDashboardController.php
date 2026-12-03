<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Admissions\GetAdmissionDashboardAction;
use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Http\Controllers\Controller;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class AdmissionDashboardController extends Controller
{
    public function __invoke(Request $request, Event $event, GetAuthenticatedUserAction $getUser, GetAdmissionDashboardAction $getDashboard): JsonResponse
    {
        Gate::authorize('view', $event);

        return response()->json(['data' => $getDashboard->handle($event, $getUser->handle($request))]);
    }
}
