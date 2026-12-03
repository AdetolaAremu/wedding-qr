<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Templates\SaveCardTemplateAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Templates\StoreCardTemplateRequest;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class EventCardTemplateController extends Controller
{
    public function show(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('update', $event);
        $template = $event->cardTemplate;

        return response()->json(['data' => $template ? [
            'id' => $template->id,
            'background_path' => $template->background_path,
            'layout' => $template->layout,
            'version' => $template->version,
        ] : null]);
    }

    public function store(StoreCardTemplateRequest $request, Event $event, SaveCardTemplateAction $save): JsonResponse
    {
        $template = $save->handle($event, $request->file('background'), [
            'width' => 906,
            'height' => 1280,
            'name' => ['x' => $request->integer('name_x'), 'y' => $request->integer('name_y')],
            'qr' => ['x' => $request->integer('qr_x'), 'y' => $request->integer('qr_y'), 'size' => $request->integer('qr_size')],
        ]);

        return response()->json(['data' => $template], 201);
    }
}
