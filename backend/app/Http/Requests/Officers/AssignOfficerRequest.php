<?php

namespace App\Http\Requests\Officers;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;

class AssignOfficerRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $event = $this->route('event');

        return $event instanceof Event && ($this->user()?->can('update', $event) ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'name' => ['nullable', 'string', 'max:255'],
            'email' => ['required', 'string', 'email:rfc', 'max:255'],
            'password' => ['nullable', 'string', 'min:8', 'max:255'],
            'entrance' => ['nullable', 'string', 'max:255'],
        ];
    }
}
