<?php

namespace App\Actions\Admissions;

use App\Enums\AdmissionOutcome;
use App\Enums\InvitationStatus;
use App\Enums\InviteeStatus;
use App\Models\Event;

class GetAdmissionDashboardAction
{
    /** @return array<string, mixed> */
    public function handle(Event $event): array
    {
        $activeGuests = $event->invitees()->where('status', InviteeStatus::Active)->count();
        $issued = $event->invitations()->where('status', InvitationStatus::Active)->count();
        $admitted = $event->admissions()->count();
        $rejected = $event->admissionAttempts()->where('outcome', AdmissionOutcome::Rejected)->count();

        $recent = $event->admissions()
            ->with(['invitation.invitee', 'officer'])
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
                'remaining' => max($issued - $admitted, 0),
                'rejected_attempts' => $rejected,
            ],
            'recent_admissions' => $recent,
            'generated_at' => now()->toIso8601String(),
        ];
    }
}
