<?php

namespace App\Actions\Admissions;

use App\Enums\AdmissionOutcome;
use App\Enums\InvitationStatus;
use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class GetAdmissionDashboardAction
{
    /** @return array<string, mixed> */
    public function handle(Event $event, ?User $viewer = null): array
    {
        $entrance = $viewer ? $event->userAssignments()->where('user_id', $viewer->id)->whereNull('revoked_at')->value('entrance') : null;
        $activeGuests = $event->invitees()->where('status', InviteeStatus::Active)->count();
        $issued = $event->invitations()->where('status', InvitationStatus::Active)->count();
        $admitted = $event->admissions()->count();
        $peopleAdmitted = $event->admissions()->sum('party_size');
        $inside = $event->admissions()->where('presence_status', 'inside')->count();
        $outside = $event->admissions()->where('presence_status', 'outside')->count();
        $rejected = $event->admissionAttempts()
            ->where('outcome', AdmissionOutcome::Rejected)
            ->when($entrance, fn (Builder $query, string $value) => $query->where('entrance', $value))
            ->count();

        $recent = $event->admissions()
            ->with(['invitation.invitee', 'officer'])
            ->when($entrance, fn (Builder $query, string $value) => $query->where('entrance', $value))
            ->latest('admitted_at')
            ->limit(15)
            ->get()
            ->map(fn ($admission): array => [
                'id' => $admission->id,
                'guest_name' => $admission->invitation->invitee->full_name,
                'reference' => $admission->invitation->reference,
                'category' => $admission->invitation->invitee->category,
                'table_number' => $admission->invitation->invitee->table_number,
                'officer_name' => $admission->officer?->name,
                'entrance' => $admission->entrance,
                'method' => $admission->method->value,
                'admitted_at' => $admission->admitted_at->toIso8601String(),
            ]);

        return [
            'summary' => [
                'active_guests' => $activeGuests,
                'invitations_issued' => $issued,
                'admitted' => $admitted,
                'people_admitted' => $peopleAdmitted,
                'currently_inside' => $inside,
                'currently_outside' => $outside,
                'remaining' => max($issued - $admitted, 0),
                'rejected_attempts' => $rejected,
            ],
            'recent_admissions' => $recent,
            'generated_at' => now()->toIso8601String(),
        ];
    }
}
