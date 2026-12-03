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
        Schema::table('invitees', function (Blueprint $table) {
            $table->timestampTz('submitted_at')->nullable()->after('full_name');
            $table->string('email')->nullable()->after('submitted_at');
            $table->boolean('attending')->nullable()->after('phone');
            $table->text('comments')->nullable()->after('attending');
            $table->string('invited_by')->nullable()->after('comments');
            $table->string('whose_guest')->nullable()->after('invited_by');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('invitees', function (Blueprint $table) {
            $table->dropColumn(['submitted_at', 'email', 'attending', 'comments', 'invited_by', 'whose_guest']);
        });
    }
};
