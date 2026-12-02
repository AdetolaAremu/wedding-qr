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
        Schema::create('invitations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('invitee_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('reference');
            $table->string('token_hash', 64)->unique();
            $table->text('encrypted_token')->nullable();
            $table->string('status')->default('active');
            $table->string('card_path')->nullable();
            $table->timestamps();

            $table->unique(['event_id', 'reference']);
            $table->index(['event_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('invitations');
    }
};
