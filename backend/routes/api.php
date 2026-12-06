<?php

use App\Http\Controllers\Api\V1\AdmissionDashboardController;
use App\Http\Controllers\Api\V1\AdmissionExportController;
use App\Http\Controllers\Api\V1\AdmissionGuestSearchController;
use App\Http\Controllers\Api\V1\AdmissionMovementController;
use App\Http\Controllers\Api\V1\AdmissionReportController;
use App\Http\Controllers\Api\V1\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Api\V1\Auth\CurrentUserController;
use App\Http\Controllers\Api\V1\EventActivationController;
use App\Http\Controllers\Api\V1\EventCancellationController;
use App\Http\Controllers\Api\V1\EventCardTemplateController;
use App\Http\Controllers\Api\V1\EventCompletionController;
use App\Http\Controllers\Api\V1\EventController;
use App\Http\Controllers\Api\V1\EventGenerationController;
use App\Http\Controllers\Api\V1\EventImportController;
use App\Http\Controllers\Api\V1\EventInviteeCancellationController;
use App\Http\Controllers\Api\V1\EventInviteeController;
use App\Http\Controllers\Api\V1\EventOfficerController;
use App\Http\Controllers\Api\V1\EventOfficerRestorationController;
use App\Http\Controllers\Api\V1\EventOfficerRevocationController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\InvitationAdmissionController;
use App\Http\Controllers\Api\V1\InvitationVerificationController;
use App\Http\Controllers\Api\V1\InviteeInvitationController;
use App\Http\Controllers\Api\V1\ManualAdmissionController;
use App\Http\Controllers\Api\V1\ManualAdmissionStatusController;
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
        Route::get('/events/{event}/invitees', [EventInviteeController::class, 'index'])
            ->name('events.invitees.index');
        Route::post('/events/{event}/invitees', [EventInviteeController::class, 'store'])
            ->name('events.invitees.store');
        Route::get('/events/{event}/invitees/{invitee}', [EventInviteeController::class, 'show'])
            ->name('events.invitees.show');
        Route::patch('/events/{event}/invitees/{invitee}', [EventInviteeController::class, 'update'])
            ->name('events.invitees.update');
        Route::post('/events/{event}/invitees/{invitee}/cancellation', EventInviteeCancellationController::class)
            ->name('events.invitees.cancellation.store');
        Route::post('/events/{event}/invitees/{invitee}/invitation', InviteeInvitationController::class)
            ->name('events.invitees.invitation.store');
        Route::post('/events/{event}/admissions/verify', InvitationVerificationController::class)
            ->name('events.admissions.verify');
        Route::post('/events/{event}/admissions', InvitationAdmissionController::class)
            ->name('events.admissions.store');
        Route::post('/events/{event}/admissions/movement', AdmissionMovementController::class)
            ->name('events.admissions.movement.store');
        Route::get('/events/{event}/admissions/dashboard', AdmissionDashboardController::class)
            ->name('events.admissions.dashboard');
        Route::get('/events/{event}/admissions/search', AdmissionGuestSearchController::class)
            ->name('events.admissions.search');
        Route::post('/events/{event}/admissions/manual', ManualAdmissionController::class)
            ->name('events.admissions.manual.store');
        Route::post('/events/{event}/admissions/manual/status', ManualAdmissionStatusController::class)
            ->name('events.admissions.manual.status.store');
        Route::get('/events/{event}/reports/admissions', AdmissionReportController::class)
            ->name('events.reports.admissions.index');
        Route::get('/events/{event}/reports/admissions/export', AdmissionExportController::class)
            ->name('events.reports.admissions.export');
        Route::get('/events/{event}/card-template', [EventCardTemplateController::class, 'show'])
            ->name('events.card-template.show');
        Route::post('/events/{event}/card-template', [EventCardTemplateController::class, 'store'])
            ->name('events.card-template.store');
        Route::post('/events/{event}/generations', [EventGenerationController::class, 'store'])
            ->name('events.generations.store');
        Route::get('/events/{event}/generations/{generation}', [EventGenerationController::class, 'show'])
            ->name('events.generations.show');
        Route::get('/events/{event}/generations/{generation}/download', [EventGenerationController::class, 'download'])
            ->name('events.generations.download');
        Route::post('/events/{event}/invitations/{invitation}/regeneration', [EventGenerationController::class, 'regenerate'])
            ->name('events.invitations.regeneration.store');
        Route::get('/events/{event}/imports/template', [EventImportController::class, 'template'])
            ->name('events.imports.template');
        Route::post('/events/{event}/imports', [EventImportController::class, 'store'])
            ->name('events.imports.store');
        Route::get('/events/{event}/imports/{import}', [EventImportController::class, 'show'])
            ->name('events.imports.show');
        Route::post('/events/{event}/imports/{import}/confirm', [EventImportController::class, 'confirm'])
            ->name('events.imports.confirm');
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
