<?php

namespace App\Http\Requests\Templates;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;

class StoreCardTemplateRequest extends FormRequest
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
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'background' => ['nullable', 'image', 'mimes:png,jpg,jpeg', 'max:10240'],
            'qr_x' => ['required', 'integer', 'min:0'],
            'qr_y' => ['required', 'integer', 'min:0'],
            'qr_size' => ['required', 'integer', 'min:100', 'max:600'],
            'name_x' => ['required', 'integer', 'min:0'],
            'name_y' => ['required', 'integer', 'min:0'],
        ];
    }
}
