<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Admissions\GetAdmissionDashboardAction;
use App\Http\Controllers\Controller;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class AdmissionDashboardController extends Controller
{
    public function __invoke(Event $event, GetAdmissionDashboardAction $getDashboard): JsonResponse
    {
        Gate::authorize('view', $event);

        return response()->json(['data' => $getDashboard->handle($event)]);
    }
}
