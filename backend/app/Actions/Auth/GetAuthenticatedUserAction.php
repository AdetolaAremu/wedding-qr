<?php

namespace App\Actions\Auth;

use App\Models\User;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\UnauthorizedHttpException;

class GetAuthenticatedUserAction
{
    public function handle(Request $request): User
    {
        $user = $request->user();

        if (! $user instanceof User) {
            throw new UnauthorizedHttpException('sanctum');
        }

        return $user->load([
            'eventAssignments' => fn ($query) => $query
                ->whereNull('revoked_at')
                ->with('event'),
        ]);
    }
}
