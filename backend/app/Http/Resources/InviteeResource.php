<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InviteeResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'full_name' => $this->full_name,
            'submitted_at' => $this->submitted_at?->toIso8601String(),
            'email' => $this->email,
            'phone' => $this->phone,
            'attending' => $this->attending,
            'additional_guests' => $this->additional_guests,
            'admission_allowance' => 1 + $this->additional_guests,
            'comments' => $this->comments,
            'invited_by' => $this->invited_by,
            'whose_guest' => $this->whose_guest,
            'category' => $this->category,
            'table_number' => $this->table_number,
            'status' => $this->status->value,
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'invitation' => $this->whenLoaded('invitation', fn (): ?array => $this->invitation ? [
                'id' => $this->invitation->id,
                'reference' => $this->invitation->reference,
                'status' => $this->invitation->status->value,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
