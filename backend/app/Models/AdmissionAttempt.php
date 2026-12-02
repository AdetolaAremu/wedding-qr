<?php

namespace App\Models;

use App\Enums\AdmissionMethod;
use App\Enums\AdmissionOutcome;
use Database\Factories\AdmissionAttemptFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['event_id', 'invitation_id', 'officer_id', 'method', 'outcome', 'reason', 'entrance', 'attempted_at'])]
class AdmissionAttempt extends Model
{
    /** @use HasFactory<AdmissionAttemptFactory> */
    use HasFactory;

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<Invitation, $this> */
    public function invitation(): BelongsTo
    {
        return $this->belongsTo(Invitation::class);
    }

    /** @return BelongsTo<User, $this> */
    public function officer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'officer_id');
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'method' => AdmissionMethod::class,
            'outcome' => AdmissionOutcome::class,
            'attempted_at' => 'datetime',
        ];
    }
}
