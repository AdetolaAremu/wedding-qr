<?php

namespace App\Actions\Reports;

use App\Models\Event;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExportAdmissionReportAction
{
    public function __construct(private readonly GetAdmissionReportAction $getReport) {}

    /** @param array<string, mixed> $filters */
    public function handle(Event $event, array $filters): StreamedResponse
    {
        $rows = $this->getReport->handle($event, $filters);

        return response()->streamDownload(function () use ($rows): void {
            $stream = fopen('php://output', 'w');
            fputcsv($stream, ['Guest', 'Table Number', 'Reference', 'Officer', 'Entrance', 'Method', 'Party Size', 'Current Status', 'Outcome', 'Reason', 'Time']);
            foreach ($rows as $row) {
                fputcsv($stream, [$row['guest_name'], $row['table_number'], $row['reference'], $row['officer_name'], $row['entrance'], $row['method'], $row['party_size'], $row['presence_status'], $row['outcome'], $row['reason'], $row['attempted_at']]);
            }
            fclose($stream);
        }, "admission-report-{$event->id}.csv", ['Content-Type' => 'text/csv']);
    }
}
