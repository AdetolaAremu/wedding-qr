<?php

namespace App\Models;

use App\Enums\InvitationStatus;
use Database\Factories\InvitationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['event_id', 'invitee_id', 'reference', 'token_hash', 'encrypted_token', 'status', 'card_path'])]
class Invitation extends Model
{
    /** @use HasFactory<InvitationFactory> */
    use HasFactory;

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<Invitee, $this> */
    public function invitee(): BelongsTo
    {
        return $this->belongsTo(Invitee::class);
    }

    /** @return HasOne<Admission, $this> */
    public function admission(): HasOne
    {
        return $this->hasOne(Admission::class);
    }

    /** @return HasMany<AdmissionAttempt, $this> */
    public function admissionAttempts(): HasMany
    {
        return $this->hasMany(AdmissionAttempt::class);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['status' => InvitationStatus::class];
    }
}
