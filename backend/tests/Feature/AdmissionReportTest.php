<?php

namespace Tests\Feature;

use App\Enums\AdmissionMethod;
use App\Enums\AdmissionOutcome;
use App\Models\AdmissionAttempt;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\Invitation;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdmissionReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_report_filters_attempts_and_exports_csv(): void
    {
        $officer = User::factory()->create(['name' => 'Main Gate Officer']);
        $event = Event::factory()->create();
        EventUser::factory()->for($officer)->for($event)->create();
        $invitee = Invitee::factory()->for($event)->create(['full_name' => 'Ada Lovelace']);
        $invitation = Invitation::factory()->for($event)->for($invitee)->create();
        AdmissionAttempt::factory()->for($event)->for($invitation)->create([
            'officer_id' => $officer->id,
            'method' => AdmissionMethod::Manual,
            'outcome' => AdmissionOutcome::Rejected,
            'reason' => 'already_admitted',
            'entrance' => 'Main gate',
        ]);

        $this->actingAs($officer)
            ->getJson("/api/v1/events/{$event->id}/reports/admissions?method=manual&outcome=rejected&entrance=Main%20gate")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.guest_name', 'Ada Lovelace')
            ->assertJsonPath('data.0.reason', 'already_admitted');

        $this->actingAs($officer)
            ->get("/api/v1/events/{$event->id}/reports/admissions/export?outcome=rejected")
            ->assertOk()
            ->assertDownload("admission-report-{$event->id}.csv");
    }
}
