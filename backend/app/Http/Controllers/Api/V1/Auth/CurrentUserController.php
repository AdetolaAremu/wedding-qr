<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use Illuminate\Http\Request;

class CurrentUserController extends Controller
{
    public function __invoke(Request $request, GetAuthenticatedUserAction $getAuthenticatedUser): UserResource
    {
        return new UserResource($getAuthenticatedUser->handle($request));
    }
}
