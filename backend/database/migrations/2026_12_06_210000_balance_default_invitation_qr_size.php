<?php

use App\Models\CardTemplate;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        CardTemplate::query()
            ->where('background_path', 'default:access-card.jpeg')
            ->each(function (CardTemplate $template): void {
                $layout = $template->layout;
                $layout['qr'] = ['x' => 1225, 'y' => 1920, 'size' => 280];
                $template->update(['layout' => $layout]);
            });
    }

    public function down(): void
    {
        CardTemplate::query()
            ->where('background_path', 'default:access-card.jpeg')
            ->each(function (CardTemplate $template): void {
                $layout = $template->layout;
                $layout['qr'] = ['x' => 1165, 'y' => 1860, 'size' => 340];
                $template->update(['layout' => $layout]);
            });
    }
};
