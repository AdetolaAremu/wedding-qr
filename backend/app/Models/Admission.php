<?php

namespace App\Models;

use App\Enums\AdmissionMethod;
use Database\Factories\AdmissionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['event_id', 'invitation_id', 'officer_id', 'method', 'party_size', 'presence_status', 'entrance', 'admitted_at', 'last_movement_at', 'idempotency_key'])]
class Admission extends Model
{
    /** @use HasFactory<AdmissionFactory> */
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
        return ['method' => AdmissionMethod::class, 'party_size' => 'integer', 'admitted_at' => 'datetime', 'last_movement_at' => 'datetime'];
    }
}
