<?php

namespace App\Actions\Imports;

use PhpOffice\PhpSpreadsheet\Cell\DataValidation;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DownloadImportTemplateAction
{
    public function handle(): StreamedResponse
    {
        return response()->streamDownload(function (): void {
            $spreadsheet = new Spreadsheet;
            $worksheet = $spreadsheet->getActiveSheet();
            $worksheet->fromArray([
                ['full_name', 'email_address', 'phone_number', 'invited_by', 'additional_guests', 'category', 'table_number'],
                ['Ada Lovelace', 'ada@example.com', '+2348000000000', "Groom's Family", 1, 'VIP', '12'],
            ]);
            $worksheet->setTitle('Guest List');
            $worksheet->getStyle('A1:G1')->applyFromArray([
                'font' => ['bold' => true, 'color' => ['rgb' => '17351F']],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'C9F8CB']],
                'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER, 'wrapText' => true],
            ]);
            $worksheet->getRowDimension(1)->setRowHeight(34);
            $worksheet->freezePane('A2');
            $worksheet->setAutoFilter('A1:G1000');
            foreach (['A' => 28, 'B' => 30, 'C' => 22, 'D' => 22, 'E' => 14, 'F' => 16, 'G' => 16] as $column => $width) {
                $worksheet->getColumnDimension($column)->setWidth($width);
            }

            $this->addDropdown($worksheet, 'D2:D1000', ["Bride's Family", "Groom's Family"], 'Invited by', "Choose Bride's Family or Groom's Family.");
            $this->addDropdown($worksheet, 'E2:E1000', ['0', '1', '2'], 'Additional guests', '0 admits the named guest only. 1 allows one companion. 2 allows two companions.');

            (new Xlsx($spreadsheet))->save('php://output');
            $spreadsheet->disconnectWorksheets();
        }, 'guest-import-template.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    /** @param array<int, string> $options */
    private function addDropdown(Worksheet $worksheet, string $range, array $options, string $title, string $prompt): void
    {
        $validation = new DataValidation;
        $validation->setType(DataValidation::TYPE_LIST);
        $validation->setErrorStyle(DataValidation::STYLE_STOP);
        $validation->setAllowBlank(true);
        $validation->setShowDropDown(true);
        $validation->setShowInputMessage(true);
        $validation->setShowErrorMessage(true);
        $validation->setErrorTitle('Select an option');
        $validation->setError('Please choose a value from the dropdown list.');
        $validation->setPromptTitle($title);
        $validation->setPrompt($prompt);
        $validation->setFormula1('"'.implode(',', $options).'"');
        $worksheet->setDataValidation($range, $validation);
    }
}
