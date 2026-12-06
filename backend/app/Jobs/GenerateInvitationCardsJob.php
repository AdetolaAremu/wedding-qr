<?php

namespace App\Jobs;

use App\Actions\Invitations\GenerateInvitationAction;
use App\Enums\GenerationJobStatus;
use App\Models\CardTemplate;
use App\Models\GenerationJob;
use App\Models\Invitee;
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
            'background_path' => 'default:access-card.jpeg',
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
                $image = $this->renderInvitation($template, $invitee->full_name, $invitee->table_number, $invitee->additional_guests, $result['token']);
                $filename = $result['invitation']->reference.'-'.$this->safeName($invitee->full_name).'.jpg';
                $zip->addFromString($filename, $image);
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
            'width' => 1792,
            'height' => 2400,
            'name' => ['x' => 860, 'y' => 2018],
            'table' => ['x' => 860, 'y' => 2070],
            'qr' => ['x' => 1288, 'y' => 1928, 'size' => 205],
        ];
    }

    private function renderInvitation(CardTemplate $template, string $name, ?string $tableNumber, int $additionalGuests, string $token): string
    {
        $background = str_starts_with($template->background_path, 'default:')
            ? base_path('../frontend/public/Gemini_Generated_Image_18oblr18oblr18ob.jpeg')
            : Storage::disk('local')->path($template->background_path);
        $source = imagecreatefromstring((string) file_get_contents($background));
        $scale = 1;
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
        $label = $name;
        $nameX = (int) ($layout['name']['x'] ?? 860) * $scale;
        $nameY = (int) ($layout['name']['y'] ?? 2018) * $scale;
        $tableX = (int) ($layout['table']['x'] ?? 860) * $scale;
        $tableY = (int) ($layout['table']['y'] ?? 2070) * $scale;
        $panel = imagecolorallocate($canvas, 248, 235, 231);
        imagefilledrectangle($canvas, 565, 1960, 1135, 2095, $panel);
        $ink = imagecolorallocate($canvas, 39, 17, 43);
        $fontPath = $this->boldFontPath();
        if ($fontPath !== null) {
            $box = imagettfbbox(42, 0, $fontPath, $label);
            $labelWidth = $box === false ? 0 : $box[2] - $box[0];
            imagettftext($canvas, 42, 0, $nameX - intdiv($labelWidth, 2), $nameY, $ink, $fontPath, $label);
        } else {
            $labelWidth = imagefontwidth(5) * strlen($label);
            $labelX = $nameX - intdiv($labelWidth, 2);
            imagestring($canvas, 5, $labelX, $nameY - imagefontheight(5), $label, $ink);
            imagestring($canvas, 5, $labelX + 1, $nameY - imagefontheight(5), $label, $ink);
        }
        imagecopy($canvas, $qr, $qrX, $qrY, 0, 0, imagesx($qr), imagesy($qr));

        $admissionLabel = 'Admits '.(1 + $additionalGuests);
        $tableLabel = filled($tableNumber)
            ? 'Table No: '.mb_strtoupper($tableNumber).'  •  '.$admissionLabel
            : $admissionLabel;
        if ($fontPath !== null) {
            $box = imagettfbbox(25, 0, $fontPath, $tableLabel);
            $tableWidth = $box === false ? 0 : $box[2] - $box[0];
            imagettftext($canvas, 25, 0, $tableX - intdiv($tableWidth, 2), $tableY, $ink, $fontPath, $tableLabel);
        } else {
            $tableWidth = imagefontwidth(3) * strlen($tableLabel);
            imagestring($canvas, 3, $tableX - intdiv($tableWidth, 2), $tableY - 12, $tableLabel, $ink);
        }
        ob_start();
        imagejpeg($canvas, null, 94);
        $image = (string) ob_get_clean();
        imagedestroy($qr);
        imagedestroy($canvas);

        return $image;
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

}
