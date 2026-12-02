<?php

namespace App\Models;

use App\Enums\GenerationJobStatus;
use App\Enums\GenerationType;
use Database\Factories\GenerationJobFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['event_id', 'created_by', 'type', 'status', 'total', 'completed', 'failed', 'output_path', 'failure_details', 'completed_at'])]
class GenerationJob extends Model
{
    /** @use HasFactory<GenerationJobFactory> */
    use HasFactory;

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'type' => GenerationType::class,
            'status' => GenerationJobStatus::class,
            'total' => 'integer',
            'completed' => 'integer',
            'failed' => 'integer',
            'failure_details' => 'array',
            'completed_at' => 'datetime',
        ];
    }
}
