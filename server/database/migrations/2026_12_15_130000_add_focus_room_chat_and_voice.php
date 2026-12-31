<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('focus_rooms', function (Blueprint $table) {
            $table->boolean('voice_open')->default(true);
            $table->boolean('chat_open')->default(true);
            $table->json('messages')->nullable();
            $table->json('voice_members')->nullable();
        });
        Schema::create('focus_room_signals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('focus_room_id')->constrained()->cascadeOnDelete();
            $table->uuid('recipient');
            $table->uuid('sender');
            $table->json('payload');
            $table->timestamp('created_at');
            $table->index(['focus_room_id', 'recipient', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('focus_room_signals');
        Schema::table('focus_rooms', fn (Blueprint $table) => $table->dropColumn(['voice_open', 'chat_open', 'messages', 'voice_members']));
    }
};
