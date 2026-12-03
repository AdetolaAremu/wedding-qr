<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\EventUser;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\Cell\DataValidation;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Tests\TestCase;

class SpreadsheetImportTest extends TestCase
{
    use RefreshDatabase;

    public function test_csv_import_previews_valid_invalid_and_duplicate_rows_then_imports_valid_rows(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();
        Invitee::factory()->for($event)->create([
            'full_name' => 'Existing Guest',
            'phone' => '+2348000000001',
        ]);

        $file = UploadedFile::fake()->createWithContent(
            'guests.csv',
            "full_name,phone,plus_one,category,table_number\n".
            "Ada Lovelace,+2348000000002,Yes,Family,12\n".
            ",+2348000000003,No,Friend,13\n".
            'Existing Guest,+2348000000001,No,VIP,1',
        )->mimeType('text/csv');

        $preview = $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/imports", ['file' => $file])
            ->assertCreated()
            ->assertJsonPath('data.status', 'preview_ready')
            ->assertJsonPath('data.summary.valid', 1)
            ->assertJsonPath('data.summary.invalid', 1)
            ->assertJsonPath('data.summary.duplicate', 1);

        $jobId = $preview->json('data.id');

        $this->actingAs($administrator)
            ->getJson("/api/v1/events/{$event->id}/imports/{$jobId}")
            ->assertOk()
            ->assertJsonCount(3, 'data.rows');

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/imports/{$jobId}/confirm")
            ->assertOk()
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.summary.imported', 1);

        $this->assertDatabaseHas('invitees', [
            'event_id' => $event->id,
            'full_name' => 'Ada Lovelace',
            'phone' => '2348000000002',
            'plus_one' => true,
        ]);
        $this->assertDatabaseMissing('invitees', [
            'event_id' => $event->id,
            'full_name' => '',
        ]);

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/imports/{$jobId}/confirm")
            ->assertOk()
            ->assertJsonPath('data.status', 'completed');
    }

    public function test_officer_cannot_upload_a_spreadsheet(): void
    {
        $officer = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->for($officer)->for($event)->create();

        $file = UploadedFile::fake()->createWithContent(
            'guests.csv',
            "full_name\nAda Lovelace",
        )->mimeType('text/csv');

        $this->actingAs($officer)
            ->postJson("/api/v1/events/{$event->id}/imports", ['file' => $file])
            ->assertForbidden();
    }

    public function test_plus_one_must_be_yes_or_no(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();

        $file = UploadedFile::fake()->createWithContent(
            'guests.csv',
            "full_name,plus_one\nAda Lovelace,Maybe",
        )->mimeType('text/csv');

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/imports", ['file' => $file])
            ->assertCreated()
            ->assertJsonPath('data.summary.invalid', 1)
            ->assertJsonPath('data.rows.0.errors.plus_one.0', 'Plus one must be Yes or No.');
    }

    public function test_guests_with_the_same_name_and_different_phone_numbers_are_valid(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();
        Invitee::factory()->for($event)->create([
            'full_name' => 'John Smith',
            'phone' => '+2348000000001',
        ]);

        $file = UploadedFile::fake()->createWithContent(
            'guests.csv',
            "full_name,phone\nJohn Smith,+2348000000002",
        )->mimeType('text/csv');

        $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/imports", ['file' => $file])
            ->assertCreated()
            ->assertJsonPath('data.summary.valid', 1)
            ->assertJsonPath('data.summary.duplicate', 0);
    }

    public function test_administrator_can_download_the_excel_template_with_family_dropdown(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();

        $response = $this->actingAs($administrator)
            ->get("/api/v1/events/{$event->id}/imports/template")
            ->assertOk()
            ->assertDownload('guest-import-template.xlsx');

        $path = tempnam(sys_get_temp_dir(), 'guest-template-');
        file_put_contents($path, $response->streamedContent());

        try {
            $worksheet = IOFactory::load($path)->getActiveSheet();
            $headers = $worksheet->rangeToArray('A1:J1')[0];

            $this->assertContains('invited_by', $headers);
            $this->assertNotContains('whose_guest', $headers);
            $this->assertSame(DataValidation::TYPE_LIST, $worksheet->getDataValidation('H2')->getType());
            $this->assertSame('"Bride Family,Groom Family"', $worksheet->getDataValidation('H2')->getFormula1());
            $this->assertSame('"Bride Family,Groom Family"', $worksheet->getDataValidation('H1000')->getFormula1());
        } finally {
            if (is_string($path) && file_exists($path)) {
                unlink($path);
            }
        }
    }

    public function test_xlsx_import_can_be_previewed(): void
    {
        $administrator = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();

        $spreadsheet = new Spreadsheet;
        $spreadsheet->getActiveSheet()->fromArray([
            ['full_name', 'phone', 'category', 'table_number', 'Submission Date'],
            ['Grace Hopper', '+2348000000004', 'Family', '14', 46358],
        ]);
        $path = tempnam(sys_get_temp_dir(), 'guest-import-');
        (new Xlsx($spreadsheet))->save($path);

        try {
            $file = new UploadedFile(
                $path,
                'guests.xlsx',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                null,
                true,
            );

            $preview = $this->actingAs($administrator)
                ->postJson("/api/v1/events/{$event->id}/imports", ['file' => $file])
                ->assertCreated()
                ->assertJsonPath('data.summary.valid', 1)
                ->assertJsonPath('data.rows.0.data.full_name', 'Grace Hopper')
                ->assertJsonPath('data.rows.0.data.submitted_at', '2026-12-02 00:00:00');

            $jobId = $preview->json('data.id');
            $this->actingAs($administrator)
                ->postJson("/api/v1/events/{$event->id}/imports/{$jobId}/confirm")
                ->assertOk()
                ->assertJsonPath('data.status', 'completed');

            $this->assertDatabaseHas('invitees', [
                'event_id' => $event->id,
                'full_name' => 'Grace Hopper',
                'submitted_at' => '2026-12-02 00:00:00',
            ]);
        } finally {
            if (is_string($path) && file_exists($path)) {
                unlink($path);
            }
        }
    }
}
