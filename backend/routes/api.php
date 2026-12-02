<?php

use App\Http\Controllers\Api\V1\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Api\V1\Auth\CurrentUserController;
use App\Http\Controllers\Api\V1\EventActivationController;
use App\Http\Controllers\Api\V1\EventCancellationController;
use App\Http\Controllers\Api\V1\EventCompletionController;
use App\Http\Controllers\Api\V1\EventController;
use App\Http\Controllers\Api\V1\EventOfficerController;
use App\Http\Controllers\Api\V1\EventOfficerRestorationController;
use App\Http\Controllers\Api\V1\EventOfficerRevocationController;
use App\Http\Controllers\Api\V1\HealthController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->name('api.v1.')->group(function (): void {
    Route::get('/health', HealthController::class)->name('health');

    Route::prefix('auth')->name('auth.')->group(function (): void {
        Route::post('/login', [AuthenticatedSessionController::class, 'store'])
            ->middleware('throttle:login')
            ->name('login');

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::get('/me', CurrentUserController::class)->name('me');
            Route::delete('/logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');
        });
    });

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::apiResource('events', EventController::class)->except('destroy');
        Route::post('/events/{event}/activation', EventActivationController::class)
            ->name('events.activation.store');
        Route::post('/events/{event}/completion', EventCompletionController::class)
            ->name('events.completion.store');
        Route::post('/events/{event}/cancellation', EventCancellationController::class)
            ->name('events.cancellation.store');
        Route::get('/events/{event}/officers', [EventOfficerController::class, 'index'])
            ->name('events.officers.index');
        Route::post('/events/{event}/officers', [EventOfficerController::class, 'store'])
            ->name('events.officers.store');
        Route::post('/events/{event}/officers/{assignment}/revocation', EventOfficerRevocationController::class)
            ->name('events.officers.revocation.store');
        Route::post('/events/{event}/officers/{assignment}/restoration', EventOfficerRestorationController::class)
            ->name('events.officers.restoration.store');
    });
});
