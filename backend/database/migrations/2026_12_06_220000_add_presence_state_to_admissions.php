<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('admissions', function (Blueprint $table): void {
            $table->string('presence_status')->default('inside')->after('party_size');
            $table->timestampTz('last_movement_at')->nullable()->after('admitted_at');
        });
    }

    public function down(): void
    {
        Schema::table('admissions', function (Blueprint $table): void {
            $table->dropColumn(['presence_status', 'last_movement_at']);
        });
    }
};
