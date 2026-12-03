<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Generations\RegenerateInvitationAction;
use App\Actions\Generations\StartCardGenerationAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Generations\StoreGenerationRequest;
use App\Models\Event;
use App\Models\GenerationJob;
use App\Models\Invitation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class EventGenerationController extends Controller
{
    public function store(StoreGenerationRequest $request, Event $event, GetAuthenticatedUserAction $getUser, StartCardGenerationAction $start): JsonResponse
    {
        $job = $start->handle($getUser->handle($request), $event, $request->validated('invitee_ids', []));

        return response()->json(['data' => $this->payload($job)], 202);
    }

    public function show(Request $request, Event $event, GenerationJob $generation): JsonResponse
    {
        Gate::authorize('view', $event);
        abort_unless($generation->event_id === $event->id, 404);

        return response()->json(['data' => $this->payload($generation)]);
    }

    public function download(Request $request, Event $event, GenerationJob $generation): BinaryFileResponse
    {
        Gate::authorize('view', $event);
        abort_unless($generation->event_id === $event->id && $generation->output_path, 404);

        return response()->download(Storage::disk('local')->path($generation->output_path), "personalized-invitations-{$event->id}.zip");
    }

    public function regenerate(Request $request, Event $event, Invitation $invitation, RegenerateInvitationAction $regenerate): JsonResponse
    {
        Gate::authorize('update', $event);
        $result = $regenerate->handle($event, $invitation);

        return response()->json(['data' => [
            'id' => $result['invitation']->id,
            'reference' => $result['invitation']->reference,
            'token' => $result['token'],
        ]]);
    }

    /** @return array<string, mixed> */
    private function payload(GenerationJob $job): array
    {
        return [
            'id' => $job->id,
            'status' => $job->status->value,
            'total' => $job->total,
            'completed' => $job->completed,
            'failed' => $job->failed,
            'download_ready' => $job->output_path !== null,
            'failure_details' => $job->failure_details,
        ];
    }
}
