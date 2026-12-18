<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('focus_rooms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('host_id')->constrained('users')->cascadeOnDelete();
            $table->string('invite', 40)->unique();
            $table->json('members');
            $table->json('settings');
            $table->string('phase', 8)->default('focus');
            $table->unsignedInteger('remaining');
            $table->unsignedBigInteger('ends_at')->nullable();
            $table->unsignedInteger('completed')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('focus_rooms');
    }
};
