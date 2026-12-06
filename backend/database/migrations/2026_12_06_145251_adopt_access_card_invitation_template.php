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
            ->update([
                'background_path' => 'default:access-card.jpeg',
                'layout' => json_encode([
                    'width' => 1792,
                    'height' => 2400,
                    'name' => ['x' => 860, 'y' => 2018],
                    'table' => ['x' => 860, 'y' => 2070],
                    'qr' => ['x' => 1288, 'y' => 1928, 'size' => 205],
                ], JSON_THROW_ON_ERROR),
            ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('card_templates')
            ->where('background_path', 'default:access-card.jpeg')
            ->update([
                'background_path' => 'default:image.png',
                'layout' => json_encode([
                    'width' => 906,
                    'height' => 1280,
                    'name' => ['x' => 453, 'y' => 92],
                    'qr' => ['x' => 60, 'y' => 983, 'size' => 92],
                ], JSON_THROW_ON_ERROR),
            ]);
    }
};
