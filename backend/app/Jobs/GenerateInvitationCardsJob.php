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
        $zipPath = "generations/{$generation->event_id}/cards-{$generation->id}.zip";
        Storage::disk('local')->makeDirectory(dirname($zipPath));
        $zip = new ZipArchive;
        $zip->open(Storage::disk('local')->path($zipPath), ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $failures = [];

        foreach (Invitee::query()->whereKey($this->inviteeIds)->get() as $invitee) {
            try {
                $result = $generateInvitation->handle($generation->creator, $generation->event, $invitee);
                $png = $this->renderCard($template, $invitee->full_name, $result['invitation']->reference, $result['token']);
                $filename = $result['invitation']->reference.'-'.$this->safeName($invitee->full_name).'.png';
                $zip->addFromString($filename, $png);
                $zip->addFromString(str_replace('.png', '.pdf', $filename), $this->renderPdf($png));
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
        return ['width' => 906, 'height' => 1280, 'name' => ['x' => 453, 'y' => 940], 'qr' => ['x' => 625, 'y' => 985, 'size' => 210]];
    }

    private function renderCard(CardTemplate $template, string $name, string $reference, string $token): string
    {
        $background = $template->background_path === 'default:image.png'
            ? base_path('../frontend/public/image.png')
            : Storage::disk('local')->path($template->background_path);
        $canvas = imagecreatefromstring((string) file_get_contents($background));
        $layout = $template->layout;
        $qrSize = (int) $layout['qr']['size'];
        $qrResult = (new PngWriter)->write(new QrCode(data: $token, errorCorrectionLevel: ErrorCorrectionLevel::High, size: $qrSize, margin: 8));
        $qr = imagecreatefromstring($qrResult->getString());
        $white = imagecolorallocatealpha($canvas, 255, 255, 255, 12);
        imagefilledrectangle($canvas, (int) $layout['qr']['x'] - 12, (int) $layout['qr']['y'] - 45, (int) $layout['qr']['x'] + $qrSize + 12, (int) $layout['qr']['y'] + $qrSize + 28, $white);
        imagecopy($canvas, $qr, (int) $layout['qr']['x'], (int) $layout['qr']['y'], 0, 0, imagesx($qr), imagesy($qr));
        $ink = imagecolorallocate($canvas, 48, 44, 42);
        imagestring($canvas, 5, (int) $layout['qr']['x'], (int) $layout['qr']['y'] - 38, mb_strimwidth($name, 0, 30, '…'), $ink);
        imagestring($canvas, 3, (int) $layout['qr']['x'], (int) $layout['qr']['y'] + $qrSize + 8, $reference, $ink);
        ob_start();
        imagepng($canvas, null, 9);
        $png = (string) ob_get_clean();
        imagedestroy($qr);
        imagedestroy($canvas);

        return $png;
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
