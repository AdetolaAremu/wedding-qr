<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Reports\ExportAdmissionReportAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\AdmissionReportRequest;
use App\Models\Event;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdmissionExportController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(AdmissionReportRequest $request, Event $event, ExportAdmissionReportAction $export): StreamedResponse
    {
        Gate::authorize('view', $event);

        return $export->handle($event, $request->validated());
    }
}
