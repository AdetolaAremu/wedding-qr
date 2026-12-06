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
            'phone' => ['required', 'string', 'max:50'],
            'attending' => ['nullable', 'boolean'],
            'additional_guests' => ['sometimes', 'integer', 'between:0,2'],
            'comments' => ['nullable', 'string', 'max:2000'],
            'invited_by' => ['required', 'string', 'in:Bride\'s Family,Groom\'s Family'],
            'whose_guest' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:100'],
            'table_number' => ['nullable', 'string', 'max:100'],
        ];
    }
}
