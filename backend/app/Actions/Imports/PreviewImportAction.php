<?php

namespace App\Actions\Imports;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\ImportJobStatus;
use App\Enums\ImportRowStatus;
use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\ImportJob;
use App\Models\ImportRow;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PhpOffice\PhpSpreadsheet\IOFactory;

class PreviewImportAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    public function handle(User $actor, Event $event, UploadedFile $file): ImportJob
    {
        $path = $file->store("imports/{$event->id}", 'local');

        $job = DB::transaction(function () use ($actor, $event, $file, $path): ImportJob {
            $job = ImportJob::query()->create([
                'event_id' => $event->id,
                'created_by' => $actor->id,
                'file_path' => $path,
                'original_filename' => $file->getClientOriginalName(),
                'status' => ImportJobStatus::Uploaded,
            ]);

            $this->buildPreview($job);
            $this->recordAuditLog->handle($actor, 'import.previewed', $job, [
                'filename' => $job->original_filename,
                'summary' => $job->summary,
            ], $event);

            return $job->load('rows');
        }, attempts: 3);

        return $job;
    }

    private function buildPreview(ImportJob $job): void
    {
        $absolutePath = Storage::disk('local')->path($job->file_path);
        $spreadsheet = IOFactory::load($absolutePath);
        $sheet = $spreadsheet->getActiveSheet();
        $rows = $sheet->toArray(null, false, false, true);

        if (! $rows) {
            $job->status = ImportJobStatus::Failed;
            $job->summary = ['valid' => 0, 'invalid' => 0, 'duplicate' => 0, 'imported' => 0];
            $job->save();
            return;
        }

        $headerRow = reset($rows);
        $headers = $this->normalizeHeaders(array_map(fn ($value) => (string) $value, $headerRow));
        $counts = ['valid' => 0, 'invalid' => 0, 'duplicate' => 0, 'imported' => 0];
        $seenNames = [];
        $seenPhones = [];

        foreach (array_slice($rows, 1) as $offset => $values) {
            $rowNumber = $offset + 2;
            $data = $this->mapRow($headers, $values);

            if (count(array_filter($data, fn ($value) => trim((string) $value) !== '')) === 0) {
                continue;
            }

            $errors = [];
            $name = trim((string) ($data['full_name'] ?? ''));
            $phone = trim((string) ($data['phone'] ?? ''));

            if ($name === '') {
                $errors['full_name'] = ['Full name is required.'];
            }
            if (mb_strlen($name) > 255) {
                $errors['full_name'] = ['Full name must not exceed 255 characters.'];
            }

            $duplicate = null;
            if ($errors === []) {
                $keyName = mb_strtolower($name);
                $duplicateQuery = $job->event->invitees()->where('status', InviteeStatus::Active);

                $duplicate = (clone $duplicateQuery)
                    ->whereRaw('LOWER(full_name) = ?', [$keyName])
                    ->first();

                if (! $duplicate && $phone !== '') {
                    $duplicate = $duplicateQuery->get()->first(
                        fn (Invitee $existing) => $this->normalizePhone((string) $existing->phone) === $this->normalizePhone($phone),
                    );
                }

                if (! $duplicate && isset($seenNames[$keyName])) {
                    $duplicate = $seenNames[$keyName];
                }
                if (! $duplicate && $phone !== '' && isset($seenPhones[$phone])) {
                    $duplicate = $seenPhones[$phone];
                }
            }

            if ($errors !== []) {
                $status = ImportRowStatus::Invalid;
                $counts['invalid']++;
            } elseif ($duplicate) {
                $status = ImportRowStatus::Duplicate;
                $counts['duplicate']++;
            } else {
                $status = ImportRowStatus::Valid;
                $counts['valid']++;
                $seenNames[mb_strtolower($name)] = true;
                if ($phone !== '') {
                    $seenPhones[$phone] = true;
                }
            }

            ImportRow::query()->create([
                'import_job_id' => $job->id,
                'row_number' => $rowNumber,
                'data' => $data,
                'status' => $status,
                'errors' => $errors ?: null,
                'duplicate_of_invitee_id' => $duplicate instanceof Invitee ? $duplicate->id : null,
            ]);
        }

        $job->status = ImportJobStatus::PreviewReady;
        $job->summary = $counts;
        $job->save();
    }

    /** @return array<string, int|string> */
    private function normalizeHeaders(array $headers): array
    {
        $normalized = [];
        foreach ($headers as $index => $header) {
            $key = mb_strtolower(trim(preg_replace('/[^a-z0-9]+/i', '_', (string) $header), '_'));
            $normalized[$index] = match ($key) {
                'name', 'guest_name', 'full_name' => 'full_name',
                'phone', 'phone_number', 'mobile' => 'phone',
                'category', 'group' => 'category',
                'table', 'table_number', 'table_no' => 'table_number',
                default => $key,
            };
        }

        return $normalized;
    }

    /** @param array<int, int|string> $headers
     *  @param array<int, mixed> $values
     *  @return array<string, string|null>
     */
    private function mapRow(array $headers, array $values): array
    {
        $data = ['full_name' => null, 'phone' => null, 'category' => null, 'table_number' => null];
        foreach ($headers as $index => $header) {
            if (is_string($header) && array_key_exists($header, $data)) {
                $value = $values[$index] ?? null;
                $data[$header] = $value === null ? null : trim((string) $value);
            }
        }
        return $data;
    }

    private function normalizePhone(?string $phone): string
    {
        return preg_replace('/\D+/', '', (string) $phone) ?? '';
    }
}
