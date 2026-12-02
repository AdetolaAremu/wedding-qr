<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ImportJobResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'original_filename' => $this->original_filename,
            'status' => $this->status->value,
            'summary' => $this->summary ?? ['valid' => 0, 'invalid' => 0, 'duplicate' => 0, 'imported' => 0],
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'rows' => ImportRowResource::collection($this->whenLoaded('rows')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
