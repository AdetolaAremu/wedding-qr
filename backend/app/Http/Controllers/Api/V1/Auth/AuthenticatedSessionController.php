<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Actions\Auth\GetAuthenticatedUserAction;
use App\Actions\Auth\LoginAction;
use App\Actions\Auth\LogoutAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuthenticatedSessionController extends Controller
{
    public function store(
        LoginRequest $request,
        LoginAction $login,
        GetAuthenticatedUserAction $getAuthenticatedUser,
    ): UserResource {
        $login->handle($request->validated(), $request->session());

        return (new UserResource($getAuthenticatedUser->handle($request)))
            ->additional(['meta' => ['message' => 'Authenticated successfully.']]);
    }

    public function destroy(Request $request, LogoutAction $logout): JsonResponse
    {
        $logout->handle($request->session());

        return response()->json([
            'data' => null,
            'meta' => ['message' => 'Logged out successfully.'],
        ]);
    }
}
