<?php

namespace App\Http\Requests\Invitees;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;

class UpdateInviteeRequest extends FormRequest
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
            'full_name' => ['sometimes', 'required', 'string', 'max:255'],
            'submitted_at' => ['sometimes', 'nullable', 'date'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'attending' => ['sometimes', 'nullable', 'boolean'],
            'plus_one' => ['sometimes', 'boolean'],
            'comments' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'invited_by' => ['sometimes', 'nullable', 'string', 'max:255'],
            'whose_guest' => ['sometimes', 'nullable', 'string', 'max:255'],
            'category' => ['sometimes', 'nullable', 'string', 'max:100'],
            'table_number' => ['sometimes', 'nullable', 'string', 'max:100'],
        ];
    }
}
