<?php

namespace App\Http\Requests\Invitees;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;

class StoreInviteeRequest extends FormRequest
{
    public function authorize(): bool
    {
        $event = $this->route('event');

        return $event instanceof Event && ($this->user()?->can('update', $event) ?? false);
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'full_name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'category' => ['nullable', 'string', 'max:100'],
            'table_number' => ['nullable', 'string', 'max:100'],
        ];
    }
}
