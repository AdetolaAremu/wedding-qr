<?php

namespace App\Actions\Imports;

use App\Actions\Audit\RecordAuditLogAction;
use App\Enums\ImportJobStatus;
use App\Enums\ImportRowStatus;
use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\ImportJob;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ConfirmImportAction
{
    public function __construct(private readonly RecordAuditLogAction $recordAuditLog) {}

    public function handle(User $actor, Event $event, ImportJob $job): ImportJob
    {
        if ($job->event_id !== $event->id) {
            abort(404);
        }
        if (! in_array($job->status, [ImportJobStatus::PreviewReady, ImportJobStatus::Confirmed, ImportJobStatus::Completed], true)) {
            throw ValidationException::withMessages([
                'import' => ['This import is not ready for confirmation.'],
            ]);
        }
        if (in_array($job->status, [ImportJobStatus::Confirmed, ImportJobStatus::Completed], true)) {
            return $job->load('rows');
        }

        return DB::transaction(function () use ($actor, $event, $job): ImportJob {
            $job->status = ImportJobStatus::Processing;
            $job->confirmed_at = now();
            $job->save();

            $imported = 0;
            foreach ($job->rows()->where('status', ImportRowStatus::Valid->value)->get() as $row) {
                $data = $row->data;
                $phone = $this->normalizePhone($data['phone'] ?? null);
                $existing = $phone === '' ? null : $event->invitees()
                    ->where('status', InviteeStatus::Active)
                    ->get()
                    ->first(fn (Invitee $invitee) => $this->normalizePhone($invitee->phone) === $phone);
                if ($existing) {
                    $row->status = ImportRowStatus::Duplicate;
                    $row->duplicate_of_invitee_id = $existing->id;
                    $row->save();

                    continue;
                }
                Invitee::query()->create([
                    'event_id' => $event->id,
                    'full_name' => $data['full_name'],
                    'submitted_at' => $data['submitted_at'] ? Carbon::parse($data['submitted_at']) : null,
                    'email' => $data['email'] ?: null,
                    'phone' => $data['phone'] ?: null,
                    'attending' => $this->attendanceValue($data['attending'] ?? null),
                    'plus_one' => $this->yesNoValue($data['plus_one'] ?? null) ?? false,
                    'comments' => $data['comments'] ?: null,
                    'invited_by' => $data['invited_by'] ?: null,
                    'whose_guest' => $data['whose_guest'] ?: null,
                    'category' => $data['category'] ?: null,
                    'table_number' => $data['table_number'] ?: null,
                    'status' => InviteeStatus::Active,
                ]);
                $row->status = ImportRowStatus::Imported;
                $row->save();
                $imported++;
            }

            $summary = $job->summary ?? [];
            $summary['imported'] = $imported;
            $job->status = ImportJobStatus::Completed;
            $job->summary = $summary;
            $job->completed_at = now();
            $job->save();

            $this->recordAuditLog->handle($actor, 'import.confirmed', $job, [
                'filename' => $job->original_filename,
                'imported' => $imported,
            ], $event);

            return $job->load('rows');
        }, attempts: 3);
    }

    private function normalizePhone(?string $phone): string
    {
        return preg_replace('/\D+/', '', (string) $phone) ?? '';
    }

    private function attendanceValue(?string $value): ?bool
    {
        return match (mb_strtolower(trim((string) $value))) {
            'yes', 'y', 'true', '1', 'attending' => true,
            'no', 'n', 'false', '0', 'not attending' => false,
            default => null,
        };
    }

    private function yesNoValue(?string $value): ?bool
    {
        return match (mb_strtolower(trim((string) $value))) {
            'yes', 'y', 'true', '1' => true,
            'no', 'n', 'false', '0', '' => false,
            default => null,
        };
    }
}
