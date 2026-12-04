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
                ['submission_date', 'full_name', 'email_address', 'phone_number', 'plus_one', 'invited_by', 'category', 'table_number'],
                ['Dec 2, 2026', 'Ada Lovelace', 'ada@example.com', '+2348000000000', 'Yes', "Groom's Family", 'VIP', '12'],
            ]);
            $worksheet->setTitle('Guest List');
            $worksheet->getStyle('A1:H1')->applyFromArray([
                'font' => ['bold' => true, 'color' => ['rgb' => '17351F']],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'C9F8CB']],
                'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER, 'wrapText' => true],
            ]);
            $worksheet->getRowDimension(1)->setRowHeight(34);
            $worksheet->freezePane('A2');
            $worksheet->setAutoFilter('A1:H1000');
            foreach (['A' => 18, 'B' => 28, 'C' => 30, 'D' => 22, 'E' => 14, 'F' => 22, 'G' => 16, 'H' => 16] as $column => $width) {
                $worksheet->getColumnDimension($column)->setWidth($width);
            }

            $this->addDropdown($worksheet, 'E2:E1000', ['Yes', 'No'], 'Plus one', 'Choose Yes or No.');
            $this->addDropdown($worksheet, 'F2:F1000', ["Bride's Family", "Groom's Family"], 'Invited by', "Choose Bride's Family or Groom's Family.");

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
