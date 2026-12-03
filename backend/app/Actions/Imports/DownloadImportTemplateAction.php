<?php

namespace App\Actions\Imports;

use Symfony\Component\HttpFoundation\StreamedResponse;

class DownloadImportTemplateAction
{
    public function handle(): StreamedResponse
    {
        return response()->streamDownload(function (): void {
            $stream = fopen('php://output', 'w');

            fputcsv($stream, ['full_name', 'phone', 'category', 'table_number']);
            fputcsv($stream, ['Ada Lovelace', '+2348000000000', 'VIP', '12']);

            fclose($stream);
        }, 'guest-import-template.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
