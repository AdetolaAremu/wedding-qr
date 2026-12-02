<?php

namespace App\Models;

use App\Enums\EventStatus;
use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['name', 'couple_names', 'starts_at', 'timezone', 'venue', 'status', 'capacity', 'banner_path'])]
class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory;

    /**
     * @return HasMany<EventUser, $this>
     */
    public function userAssignments(): HasMany
    {
        return $this->hasMany(EventUser::class);
    }

    /**
     * @return BelongsToMany<User, $this>
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'event_users')
            ->withPivot(['role', 'entrance', 'revoked_at'])
            ->withTimestamps();
    }

    /** @return HasMany<Invitee, $this> */
    public function invitees(): HasMany
    {
        return $this->hasMany(Invitee::class);
    }

    /** @return HasMany<Invitation, $this> */
    public function invitations(): HasMany
    {
        return $this->hasMany(Invitation::class);
    }

    /** @return HasOne<CardTemplate, $this> */
    public function cardTemplate(): HasOne
    {
        return $this->hasOne(CardTemplate::class);
    }

    /** @return HasMany<ImportJob, $this> */
    public function importJobs(): HasMany
    {
        return $this->hasMany(ImportJob::class);
    }

    /** @return HasMany<GenerationJob, $this> */
    public function generationJobs(): HasMany
    {
        return $this->hasMany(GenerationJob::class);
    }

    /** @return HasMany<Admission, $this> */
    public function admissions(): HasMany
    {
        return $this->hasMany(Admission::class);
    }

    /** @return HasMany<AdmissionAttempt, $this> */
    public function admissionAttempts(): HasMany
    {
        return $this->hasMany(AdmissionAttempt::class);
    }

    /** @return HasMany<AuditLog, $this> */
    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'status' => EventStatus::class,
            'capacity' => 'integer',
        ];
    }
}
