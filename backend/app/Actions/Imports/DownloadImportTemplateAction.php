<?php

namespace App\Actions\Imports;

use Symfony\Component\HttpFoundation\StreamedResponse;

class DownloadImportTemplateAction
{
    public function handle(): StreamedResponse
    {
        return response()->streamDownload(function (): void {
            $stream = fopen('php://output', 'w');

            fputcsv($stream, ['submission_date', 'full_name', 'email_address', 'phone_number', 'will_you_be_attending', 'comments_questions_or_special_needs', 'invited_by', 'whose_guest', 'category', 'table_number']);
            fputcsv($stream, ['Dec 2, 2026', 'Ada Lovelace', 'ada@example.com', '+2348000000000', 'Yes', 'Coming with 2 guests', "The Groom's family", '', 'VIP', '12']);

            fclose($stream);
        }, 'guest-import-template.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
