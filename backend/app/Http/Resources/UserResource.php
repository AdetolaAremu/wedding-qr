<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'platform_role' => $this->platform_role?->value,
            'event_assignments' => $this->whenLoaded('eventAssignments', fn (): array => $this->eventAssignments
                ->map(fn ($assignment): array => [
                    'event_id' => $assignment->event_id,
                    'event_name' => $assignment->event->name,
                    'role' => $assignment->role->value,
                    'entrance' => $assignment->entrance,
                ])->all()),
        ];
    }
}
