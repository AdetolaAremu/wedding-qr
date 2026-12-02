<?php

namespace Tests\Feature;

use App\Enums\AdmissionMethod;
use App\Enums\AdmissionOutcome;
use App\Enums\GenerationJobStatus;
use App\Enums\GenerationType;
use App\Enums\ImportJobStatus;
use App\Enums\ImportRowStatus;
use App\Enums\InvitationStatus;
use App\Enums\InviteeStatus;
use App\Models\Admission;
use App\Models\AdmissionAttempt;
use App\Models\AuditLog;
use App\Models\CardTemplate;
use App\Models\Event;
use App\Models\GenerationJob;
use App\Models\ImportJob;
use App\Models\ImportRow;
use App\Models\Invitation;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class RemainingSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_brd_tables_and_critical_columns_exist(): void
    {
        $expectedColumns = [
            'invitees' => ['event_id', 'full_name', 'phone', 'category', 'table_number', 'status'],
            'invitations' => ['event_id', 'invitee_id', 'reference', 'token_hash', 'status', 'card_path'],
            'card_templates' => ['event_id', 'background_path', 'layout', 'version'],
            'import_jobs' => ['event_id', 'created_by', 'file_path', 'status', 'summary'],
            'import_rows' => ['import_job_id', 'row_number', 'data', 'status', 'errors'],
            'generation_jobs' => ['event_id', 'created_by', 'type', 'status', 'total', 'completed', 'failed'],
            'admissions' => ['event_id', 'invitation_id', 'officer_id', 'method', 'admitted_at', 'idempotency_key'],
            'admission_attempts' => ['event_id', 'invitation_id', 'officer_id', 'outcome', 'reason', 'attempted_at'],
            'audit_logs' => ['event_id', 'actor_id', 'action', 'entity_type', 'entity_id', 'metadata'],
        ];

        foreach ($expectedColumns as $table => $columns) {
            $this->assertTrue(Schema::hasColumns($table, $columns), $table.' is missing expected columns.');
        }
    }

    public function test_operational_records_persist_with_enum_and_json_casts(): void
    {
        $event = Event::factory()->create();
        $officer = User::factory()->create();
        $invitee = Invitee::factory()->for($event)->create();
        $invitation = Invitation::factory()->for($event)->for($invitee)->create();

        $template = CardTemplate::factory()->for($event)->create();
        $importJob = ImportJob::factory()->for($event)->for($officer, 'creator')->create();
        $importRow = ImportRow::factory()->for($importJob)->create();
        $generationJob = GenerationJob::factory()->for($event)->for($officer, 'creator')->create();
        $admission = Admission::factory()
            ->for($event)
            ->for($invitation)
            ->for($officer, 'officer')
            ->create();
        $attempt = AdmissionAttempt::factory()
            ->for($event)
            ->for($invitation)
            ->for($officer, 'officer')
            ->create();
        $auditLog = AuditLog::factory()->for($event)->for($officer, 'actor')->create();

        $this->assertSame(InviteeStatus::Active, $invitee->status);
        $this->assertSame(InvitationStatus::Active, $invitation->status);
        $this->assertIsArray($template->layout);
        $this->assertSame(ImportJobStatus::Uploaded, $importJob->status);
        $this->assertSame(ImportRowStatus::Valid, $importRow->status);
        $this->assertSame(GenerationType::CardsZip, $generationJob->type);
        $this->assertSame(GenerationJobStatus::Pending, $generationJob->status);
        $this->assertSame(AdmissionMethod::Qr, $admission->method);
        $this->assertSame(AdmissionOutcome::Admitted, $attempt->outcome);
        $this->assertIsArray($auditLog->metadata);
    }

    public function test_an_invitation_can_only_be_admitted_once(): void
    {
        $event = Event::factory()->create();
        $invitee = Invitee::factory()->for($event)->create();
        $invitation = Invitation::factory()->for($event)->for($invitee)->create();

        Admission::factory()->for($event)->for($invitation)->create();

        $this->expectException(UniqueConstraintViolationException::class);

        Admission::factory()->for($event)->for($invitation)->create();
    }

    public function test_admission_idempotency_keys_are_unique_within_an_event(): void
    {
        $event = Event::factory()->create();
        $firstInvitee = Invitee::factory()->for($event)->create();
        $secondInvitee = Invitee::factory()->for($event)->create();
        $firstInvitation = Invitation::factory()->for($event)->for($firstInvitee)->create();
        $secondInvitation = Invitation::factory()->for($event)->for($secondInvitee)->create();
        $idempotencyKey = Str::uuid();

        Admission::factory()->for($event)->for($firstInvitation)->create([
            'idempotency_key' => $idempotencyKey,
        ]);

        $this->expectException(UniqueConstraintViolationException::class);

        Admission::factory()->for($event)->for($secondInvitation)->create([
            'idempotency_key' => $idempotencyKey,
        ]);
    }
}
