<?php

namespace App\Http\Requests\Admissions;

use Illuminate\Foundation\Http\FormRequest;

class ManualAdmissionStatusRequest extends FormRequest
{
    public function authorize(): bool { return $this->user() !== null; }

    public function rules(): array
    {
        return [
            'invitation_id' => ['required', 'integer'],
            'action' => ['required', 'in:step_out,step_in,reject'],
            'entrance' => ['nullable', 'string', 'max:255'],
        ];
    }
}
