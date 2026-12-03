<?php

namespace App\Actions\Imports;

use PhpOffice\PhpSpreadsheet\Cell\DataValidation;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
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
                ['submission_date', 'full_name', 'email_address', 'phone_number', 'will_you_be_attending', 'plus_one', 'comments_questions_or_special_needs', 'invited_by', 'category', 'table_number'],
                ['Dec 2, 2026', 'Ada Lovelace', 'ada@example.com', '+2348000000000', 'Yes', 'Yes', '', 'Groom Family', 'VIP', '12'],
            ]);
            $worksheet->getStyle('A1:J1')->getFont()->setBold(true);
            $worksheet->freezePane('A2');
            $worksheet->setAutoFilter('A1:J1000');

            $validation = new DataValidation;
            $validation->setType(DataValidation::TYPE_LIST);
            $validation->setErrorStyle(DataValidation::STYLE_STOP);
            $validation->setAllowBlank(true);
            $validation->setShowInputMessage(true);
            $validation->setShowErrorMessage(true);
            $validation->setErrorTitle('Choose a family');
            $validation->setError('Select Bride Family or Groom Family from the list.');
            $validation->setPromptTitle('Invited by');
            $validation->setPrompt('Choose Bride Family or Groom Family.');
            $validation->setFormula1('"Bride Family,Groom Family"');
            $worksheet->setDataValidation('H2:H1000', $validation);

            (new Xlsx($spreadsheet))->save('php://output');
            $spreadsheet->disconnectWorksheets();
        }, 'guest-import-template.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }
}
