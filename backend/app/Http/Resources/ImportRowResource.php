<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ImportRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'row_number' => $this->row_number,
            'data' => $this->data,
            'status' => $this->status->value,
            'errors' => $this->errors ?? [],
            'duplicate_of_invitee_id' => $this->duplicate_of_invitee_id,
        ];
    }
}
