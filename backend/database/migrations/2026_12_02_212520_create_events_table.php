<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('couple_names');
            $table->timestampTz('starts_at');
            $table->string('timezone')->default('Africa/Lagos');
            $table->string('venue');
            $table->string('status')->default('draft');
            $table->unsignedInteger('capacity')->nullable();
            $table->string('banner_path')->nullable();
            $table->timestamps();

            $table->index(['status', 'starts_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
