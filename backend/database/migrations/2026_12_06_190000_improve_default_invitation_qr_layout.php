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
                $layout['qr'] = ['x' => 1278, 'y' => 1918, 'size' => 225];
                $template->update(['layout' => $layout]);
            });
    }

    public function down(): void
    {
        CardTemplate::query()
            ->where('background_path', 'default:access-card.jpeg')
            ->each(function (CardTemplate $template): void {
                $layout = $template->layout;
                $layout['qr'] = ['x' => 1288, 'y' => 1928, 'size' => 205];
                $template->update(['layout' => $layout]);
            });
    }
};
