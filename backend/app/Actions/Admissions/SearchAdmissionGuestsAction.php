<?php

namespace App\Actions\Admissions;

use App\Models\Event;
use App\Support\PhoneSearch;
use Illuminate\Database\Eloquent\Builder;

class SearchAdmissionGuestsAction
{
    /** @return array<int, array<string, mixed>> */
    public function handle(Event $event, string $search): array
    {
        $term = '%'.mb_strtolower(trim($search)).'%';

        return $event->invitations()
            ->with(['invitee', 'admission'])
            ->where(function (Builder $query) use ($term, $search): void {
                $query->whereRaw('LOWER(reference) LIKE ?', [$term])
                    ->orWhereHas('invitee', function (Builder $invitee) use ($term, $search): void {
                        $invitee->whereRaw('LOWER(full_name) LIKE ?', [$term])
                            ->where(function (Builder $phoneQuery) use ($term, $search): void {
                                $phoneQuery->whereRaw('LOWER(COALESCE(phone, \'\')) LIKE ?', [$term]);
                                PhoneSearch::addTo($phoneQuery, 'phone', $search);
                            }, boolean: 'or');
                    });
            })
            ->limit(20)
            ->get()
            ->map(fn ($invitation): array => [
                'invitation_id' => $invitation->id,
                'reference' => $invitation->reference,
                'guest_name' => $invitation->invitee->full_name,
                'phone' => $invitation->invitee->phone,
                'category' => $invitation->invitee->category,
                'table_number' => $invitation->invitee->table_number,
                'additional_guests' => $invitation->invitee->additional_guests,
                'admission_allowance' => 1 + $invitation->invitee->additional_guests,
                'status' => $invitation->status->value,
                'admitted' => $invitation->admission !== null,
                'admitted_at' => $invitation->admission?->admitted_at?->toIso8601String(),
                'presence_status' => $invitation->admission?->presence_status,
            ])
            ->all();
    }
}
