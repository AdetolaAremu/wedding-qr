<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Admissions\SearchAdmissionGuestsAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admissions\SearchAdmissionGuestRequest;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class AdmissionGuestSearchController extends Controller
{
    public function __invoke(SearchAdmissionGuestRequest $request, Event $event, SearchAdmissionGuestsAction $searchGuests): JsonResponse
    {
        Gate::authorize('view', $event);

        return response()->json(['data' => $searchGuests->handle($event, $request->validated('q'))]);
    }
}
