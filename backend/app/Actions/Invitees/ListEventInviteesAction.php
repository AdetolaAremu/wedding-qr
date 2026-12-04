<?php

namespace App\Actions\Invitees;

use App\Enums\InviteeStatus;
use App\Models\Event;
use App\Models\Invitee;
use App\Support\PhoneSearch;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

class ListEventInviteesAction
{
    /**
     * @param  array<string, mixed>  $filters
     * @return LengthAwarePaginator<int, Invitee>
     */
    public function handle(Event $event, array $filters): LengthAwarePaginator
    {
        $search = Str::lower(trim((string) ($filters['search'] ?? '')));
        $status = InviteeStatus::tryFrom((string) ($filters['status'] ?? ''));

        return $event->invitees()
            ->with('invitation')
            ->when($search !== '', function (Builder $query) use ($search): void {
                $term = '%'.$search.'%';
                $query->where(function (Builder $query) use ($term, $search): void {
                    $query->whereRaw('LOWER(full_name) LIKE ?', [$term])
                        ->where(function (Builder $phoneQuery) use ($term, $search): void {
                            $phoneQuery->whereRaw('LOWER(COALESCE(phone, \'\')) LIKE ?', [$term]);
                            PhoneSearch::addTo($phoneQuery, 'phone', $search);
                        }, boolean: 'or')
                        ->orWhereHas('invitation', fn (Builder $invitation) => $invitation
                            ->whereRaw('LOWER(reference) LIKE ?', [$term]));
                });
            })
            ->when($status, fn (Builder $query) => $query->where('status', $status))
            ->when($filters['category'] ?? null, fn (Builder $query, string $category) => $query->where('category', $category))
            ->when($filters['table_number'] ?? null, fn (Builder $query, string $table) => $query->where('table_number', $table))
            ->orderBy('full_name')
            ->orderBy('id')
            ->paginate(min(max((int) ($filters['per_page'] ?? 25), 1), 100));
    }
}
