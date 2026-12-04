<?php

namespace App\Jobs;

use App\Actions\Invitations\GenerateInvitationAction;
use App\Enums\GenerationJobStatus;
use App\Models\CardTemplate;
use App\Models\GenerationJob;
use App\Models\Invitee;
use Dompdf\Dompdf;
use Dompdf\Options;
use Endroid\QrCode\ErrorCorrectionLevel;
use Endroid\QrCode\QrCode;
use Endroid\QrCode\Writer\PngWriter;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Throwable;
use ZipArchive;

class GenerateInvitationCardsJob implements ShouldQueue
{
    use Queueable;

    public int $timeout = 1200;

    /** @param array<int, int> $inviteeIds */
    public function __construct(public int $generationJobId, public array $inviteeIds) {}

    /**
     * Execute the job.
     */
    public function handle(GenerateInvitationAction $generateInvitation): void
    {
        $generation = GenerationJob::query()->with(['event', 'creator'])->findOrFail($this->generationJobId);
        $generation->update(['status' => GenerationJobStatus::Processing]);
        $template = $generation->event->cardTemplate ?? CardTemplate::query()->create([
            'event_id' => $generation->event_id,
            'background_path' => 'default:image.png',
            'layout' => $this->defaultLayout(),
        ]);
        $zipPath = "generations/{$generation->event_id}/invitations-{$generation->id}.zip";
        Storage::disk('local')->makeDirectory(dirname($zipPath));
        $zip = new ZipArchive;
        $zip->open(Storage::disk('local')->path($zipPath), ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $failures = [];

        foreach (Invitee::query()->whereKey($this->inviteeIds)->get() as $invitee) {
            try {
                $result = $generateInvitation->handle($generation->creator, $generation->event, $invitee);
                $png = $this->renderInvitation($template, $invitee->full_name, $invitee->table_number, $result['token']);
                $filename = $result['invitation']->reference.'-'.$this->safeName($invitee->full_name).'.pdf';
                $zip->addFromString($filename, $this->renderPdf($png));
                $result['invitation']->update(['card_path' => $zipPath.'#'.$filename]);
                $generation->increment('completed');
            } catch (Throwable $exception) {
                $generation->increment('failed');
                $failures[] = ['invitee_id' => $invitee->id, 'message' => $exception->getMessage()];
            }
        }

        $zip->close();
        $generation->refresh()->update([
            'status' => $generation->failed === 0 ? GenerationJobStatus::Completed : ($generation->completed > 0 ? GenerationJobStatus::PartiallyCompleted : GenerationJobStatus::Failed),
            'output_path' => $zipPath,
            'failure_details' => $failures ?: null,
            'completed_at' => now(),
        ]);
    }

    /** @return array<string, mixed> */
    private function defaultLayout(): array
    {
        return [
            'width' => 906,
            'height' => 1280,
            'name' => ['x' => 453, 'y' => 92],
            'qr' => ['x' => 60, 'y' => 983, 'size' => 92],
        ];
    }

    private function renderInvitation(CardTemplate $template, string $name, ?string $tableNumber, string $token): string
    {
        $background = $template->background_path === 'default:image.png'
            ? base_path('../frontend/public/image.png')
            : Storage::disk('local')->path($template->background_path);
        $source = imagecreatefromstring((string) file_get_contents($background));
        $scale = 2;
        $canvas = imagecreatetruecolor(imagesx($source) * $scale, imagesy($source) * $scale);
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, imagesx($canvas), imagesy($canvas), imagesx($source), imagesy($source));
        imageconvolution($canvas, [[0, -0.35, 0], [-0.35, 2.4, -0.35], [0, -0.35, 0]], 1, 0);
        imagedestroy($source);
        $layout = $template->layout;
        $qrSize = (int) $layout['qr']['size'] * $scale;
        $qrResult = (new PngWriter)->write(new QrCode(data: $token, errorCorrectionLevel: ErrorCorrectionLevel::High, size: $qrSize, margin: 3));
        $qr = imagecreatefromstring($qrResult->getString());
        $qrX = max((int) $layout['qr']['x'], 0) * $scale;
        $qrY = max((int) $layout['qr']['y'], 0) * $scale;
        $label = 'Dear '.$name;
        $nameX = (int) ($layout['name']['x'] ?? 453) * $scale;
        $nameY = (int) ($layout['name']['y'] ?? 92) * $scale;
        $ink = imagecolorallocate($canvas, 61, 73, 53);
        $fontPath = $this->boldFontPath();
        if ($fontPath !== null) {
            $box = imagettfbbox(36, 0, $fontPath, $label);
            $labelWidth = $box === false ? 0 : $box[2] - $box[0];
            imagettftext($canvas, 36, 0, $nameX - intdiv($labelWidth, 2), $nameY, $ink, $fontPath, $label);
        } else {
            $labelWidth = imagefontwidth(5) * strlen($label);
            $labelX = $nameX - intdiv($labelWidth, 2);
            imagestring($canvas, 5, $labelX, $nameY - imagefontheight(5), $label, $ink);
            imagestring($canvas, 5, $labelX + 1, $nameY - imagefontheight(5), $label, $ink);
        }
        imagecopy($canvas, $qr, $qrX, $qrY, 0, 0, imagesx($qr), imagesy($qr));

        if (filled($tableNumber)) {
            $pillY = $qrY + $qrSize + 12;
            $pillHeight = 42;
            $radius = intdiv($pillHeight, 2);
            $green = imagecolorallocate($canvas, 61, 86, 42);
            imagefilledrectangle($canvas, $qrX + $radius, $pillY, $qrX + $qrSize - $radius, $pillY + $pillHeight, $green);
            imagefilledellipse($canvas, $qrX + $radius, $pillY + $radius, $pillHeight, $pillHeight, $green);
            imagefilledellipse($canvas, $qrX + $qrSize - $radius, $pillY + $radius, $pillHeight, $pillHeight, $green);
            $tableLabel = 'TABLE '.mb_strtoupper($tableNumber);
            $white = imagecolorallocate($canvas, 255, 255, 255);
            if ($fontPath !== null) {
                $box = imagettfbbox(16, 0, $fontPath, $tableLabel);
                $tableWidth = $box === false ? 0 : $box[2] - $box[0];
                imagettftext($canvas, 16, 0, $qrX + intdiv($qrSize - $tableWidth, 2), $pillY + 28, $white, $fontPath, $tableLabel);
            } else {
                $tableWidth = imagefontwidth(3) * strlen($tableLabel);
                imagestring($canvas, 3, $qrX + intdiv($qrSize - $tableWidth, 2), $pillY + 10, $tableLabel, $white);
            }
        }
        ob_start();
        imagepng($canvas, null, 9);
        $png = (string) ob_get_clean();
        imagedestroy($qr);
        imagedestroy($canvas);

        return $png;
    }

    private function boldFontPath(): ?string
    {
        foreach (['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf'] as $path) {
            if (is_file($path)) {
                return $path;
            }
        }

        return null;
    }

    private function safeName(string $name): string
    {
        return trim(preg_replace('/[^a-z0-9]+/i', '-', $name) ?? 'guest', '-');
    }

    private function renderPdf(string $png): string
    {
        $options = new Options;
        $options->set('isRemoteEnabled', false);
        $pdf = new Dompdf($options);
        $pdf->loadHtml('<html><body style="margin:0"><img style="width:100%;height:100%" src="data:image/png;base64,'.base64_encode($png).'"></body></html>');
        $pdf->setPaper([0, 0, 679.5, 960]);
        $pdf->render();

        return $pdf->output();
    }
}
