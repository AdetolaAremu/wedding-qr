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
            'submitted_at' => ['nullable', 'date'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'attending' => ['nullable', 'boolean'],
            'plus_one' => ['sometimes', 'boolean'],
            'comments' => ['nullable', 'string', 'max:2000'],
            'invited_by' => ['nullable', 'string', 'max:255'],
            'whose_guest' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:100'],
            'table_number' => ['nullable', 'string', 'max:100'],
        ];
    }
}
