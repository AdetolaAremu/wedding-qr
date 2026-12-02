<?php

namespace App\Models;

use App\Enums\ImportRowStatus;
use Database\Factories\ImportRowFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['import_job_id', 'row_number', 'data', 'status', 'errors', 'duplicate_of_invitee_id'])]
class ImportRow extends Model
{
    /** @use HasFactory<ImportRowFactory> */
    use HasFactory;

    /** @return BelongsTo<ImportJob, $this> */
    public function importJob(): BelongsTo
    {
        return $this->belongsTo(ImportJob::class);
    }

    /** @return BelongsTo<Invitee, $this> */
    public function duplicateInvitee(): BelongsTo
    {
        return $this->belongsTo(Invitee::class, 'duplicate_of_invitee_id');
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'data' => 'array',
            'status' => ImportRowStatus::class,
            'errors' => 'array',
        ];
    }
}
