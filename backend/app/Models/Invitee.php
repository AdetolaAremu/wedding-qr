<?php

namespace App\Models;

use App\Enums\InviteeStatus;
use Database\Factories\InviteeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['event_id', 'full_name', 'submitted_at', 'email', 'phone', 'attending', 'additional_guests', 'comments', 'invited_by', 'whose_guest', 'category', 'table_number', 'status', 'cancelled_at'])]
class Invitee extends Model
{
    /** @use HasFactory<InviteeFactory> */
    use HasFactory;

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return HasOne<Invitation, $this> */
    public function invitation(): HasOne
    {
        return $this->hasOne(Invitation::class);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'status' => InviteeStatus::class,
            'submitted_at' => 'datetime',
            'attending' => 'boolean',
            'additional_guests' => 'integer',
            'cancelled_at' => 'datetime',
        ];
    }
}
