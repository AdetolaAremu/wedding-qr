<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invitees', function (Blueprint $table): void {
            $table->unsignedTinyInteger('additional_guests')->default(0)->after('plus_one');
        });

        DB::table('invitees')->where('plus_one', true)->update(['additional_guests' => 1]);
    }

    public function down(): void
    {
        Schema::table('invitees', function (Blueprint $table): void {
            $table->dropColumn('additional_guests');
        });
    }
};
