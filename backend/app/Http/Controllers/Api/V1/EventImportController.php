<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Imports\ConfirmImportAction;
use App\Actions\Imports\DownloadImportTemplateAction;
use App\Actions\Imports\PreviewImportAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Imports\StoreImportRequest;
use App\Http\Resources\ImportJobResource;
use App\Models\Event;
use App\Models\ImportJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EventImportController extends Controller
{
    public function template(Event $event, DownloadImportTemplateAction $downloadTemplate): StreamedResponse
    {
        Gate::authorize('update', $event);

        return $downloadTemplate->handle();
    }

    public function store(
        StoreImportRequest $request,
        Event $event,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        PreviewImportAction $previewImport,
    ): JsonResponse {
        $job = $previewImport->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $request->file('file'),
        );

        return (new ImportJobResource($job))->response()->setStatusCode(201);
    }

    public function show(Event $event, ImportJob $import): ImportJobResource
    {
        Gate::authorize('update', $event);
        abort_unless($import->event_id === $event->id, 404);

        return new ImportJobResource($import->load('rows'));
    }

    public function confirm(
        Request $request,
        Event $event,
        ImportJob $import,
        GetAuthenticatedUserAction $getAuthenticatedUser,
        ConfirmImportAction $confirmImport,
    ): ImportJobResource {
        Gate::authorize('update', $event);

        $job = $confirmImport->handle(
            $getAuthenticatedUser->handle($request),
            $event,
            $import,
        );

        return new ImportJobResource($job);
    }
}
