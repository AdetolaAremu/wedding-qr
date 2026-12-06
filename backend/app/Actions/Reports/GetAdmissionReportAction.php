<?php

namespace App\Actions\Reports;

use App\Models\Event;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class GetAdmissionReportAction
{
    /** @param array<string, mixed> $filters
     * @return Collection<int, array<string, mixed>>
     */
    public function handle(Event $event, array $filters): Collection
    {
        return $event->admissionAttempts()
            ->with(['invitation.invitee', 'invitation.admission', 'officer'])
            ->when($filters['from'] ?? null, fn (Builder $query, string $from) => $query->where('attempted_at', '>=', $from))
            ->when($filters['to'] ?? null, fn (Builder $query, string $to) => $query->where('attempted_at', '<=', $to))
            ->when($filters['officer_id'] ?? null, fn (Builder $query, int $id) => $query->where('officer_id', $id))
            ->when($filters['entrance'] ?? null, fn (Builder $query, string $entrance) => $query->where('entrance', $entrance))
            ->when($filters['method'] ?? null, fn (Builder $query, string $method) => $query->where('method', $method))
            ->when($filters['outcome'] ?? null, fn (Builder $query, string $outcome) => $query->where('outcome', $outcome))
            ->latest('attempted_at')
            ->limit(1000)
            ->get()
            ->map(fn ($attempt): array => [
                'id' => $attempt->id,
                'guest_name' => $attempt->invitation?->invitee?->full_name,
                'reference' => $attempt->invitation?->reference,
                'table_number' => $attempt->invitation?->invitee?->table_number,
                'officer_name' => $attempt->officer?->name,
                'entrance' => $attempt->entrance,
                'method' => $attempt->method->value,
                'outcome' => $attempt->outcome->value,
                'party_size' => $attempt->invitation?->admission?->party_size,
                'presence_status' => $attempt->invitation?->admission?->presence_status,
                'reason' => $attempt->reason,
                'attempted_at' => $attempt->attempted_at->toIso8601String(),
            ]);
    }
}
