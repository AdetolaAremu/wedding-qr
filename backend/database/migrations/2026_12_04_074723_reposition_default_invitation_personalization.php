<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('card_templates')
            ->where('background_path', 'default:image.png')
            ->orderBy('id')
            ->eachById(function (object $template): void {
                $layout = json_decode((string) $template->layout, true) ?: [];
                $layout['name'] = ['x' => 453, 'y' => 92];
                $layout['qr'] = ['x' => 60, 'y' => 983, 'size' => 92];

                DB::table('card_templates')->where('id', $template->id)->update([
                    'layout' => json_encode($layout, JSON_THROW_ON_ERROR),
                ]);
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('card_templates')
            ->where('background_path', 'default:image.png')
            ->orderBy('id')
            ->eachById(function (object $template): void {
                $layout = json_decode((string) $template->layout, true) ?: [];
                unset($layout['name']);
                $layout['qr'] = ['x' => 80, 'y' => 100, 'size' => 120];

                DB::table('card_templates')->where('id', $template->id)->update([
                    'layout' => json_encode($layout, JSON_THROW_ON_ERROR),
                ]);
            });
    }
};
