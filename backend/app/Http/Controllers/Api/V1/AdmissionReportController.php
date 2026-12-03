<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Reports\GetAdmissionReportAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\AdmissionReportRequest;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class AdmissionReportController extends Controller
{
    public function __invoke(AdmissionReportRequest $request, Event $event, GetAdmissionReportAction $getReport): JsonResponse
    {
        Gate::authorize('view', $event);

        return response()->json(['data' => $getReport->handle($event, $request->validated())]);
    }
}
