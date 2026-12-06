<?php

namespace App\Http\Requests\Reports;

use Illuminate\Foundation\Http\FormRequest;

class AdmissionReportRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'officer_id' => ['nullable', 'integer'],
            'entrance' => ['nullable', 'string', 'max:255'],
            'method' => ['nullable', 'in:qr,manual'],
            'outcome' => ['nullable', 'in:admitted,rejected,stepped_out,stepped_in'],
        ];
    }
}
