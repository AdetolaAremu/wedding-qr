<?php

namespace App\Http\Resources;

use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EventResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var Event $event */
        $event = $this->resource;

        return [
            'id' => $event->id,
            'name' => $event->name,
            'couple_names' => $event->couple_names,
            'starts_at' => $event->starts_at->toIso8601String(),
            'timezone' => $event->timezone,
            'venue' => $event->venue,
            'status' => $event->status->value,
            'capacity' => $event->capacity,
            'banner_path' => $event->banner_path,
            'permissions' => [
                'update' => $request->user()?->can('update', $event) ?? false,
                'manage_lifecycle' => $request->user()?->can('update', $event) ?? false,
            ],
            'created_at' => $event->created_at->toIso8601String(),
            'updated_at' => $event->updated_at->toIso8601String(),
        ];
    }
}
