<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        // MySQL DDL is not transactional: allow a failed initial deployment to resume.
        if (!Schema::hasColumn('focus_rooms', 'is_fixed')) Schema::table('focus_rooms', function (Blueprint $table) {
            $table->unsignedBigInteger('host_id')->nullable()->change();
            $table->boolean('is_fixed')->default(false);
            $table->string('fixed_key', 40)->nullable()->unique();
            $table->uuid('media_room')->nullable()->unique();
            $table->unsignedInteger('policy_revision')->default(1);
        });
        if (!Schema::hasTable('focus_room_memberships')) Schema::create('focus_room_memberships', function (Blueprint $table) {
            $table->id();
            $table->foreignId('focus_room_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->uuid('media_identity')->unique();
            $table->uuid('media_session')->nullable();
            $table->timestamp('media_token_issued_at')->nullable();
            $table->dateTime('joined_at');
            $table->dateTime('last_seen_at');
            $table->timestamp('left_at')->nullable();
            $table->string('exit_reason', 24)->nullable();
            $table->boolean('media_connected')->default(false);
            $table->boolean('camera_published')->default(false);
            $table->boolean('microphone_published')->default(false);
            $table->timestamp('camera_deadline')->nullable();
            $table->unique(['focus_room_id', 'user_id']);
            $table->index(['focus_room_id', 'left_at', 'last_seen_at']);
        });
        if (!Schema::hasTable('focus_room_messages')) Schema::create('focus_room_messages', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('focus_room_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('text', 500);
            $table->dateTime('created_at');
            $table->index(['focus_room_id', 'created_at']);
        });
        if (!Schema::hasTable('focus_camera_backgrounds')) Schema::create('focus_camera_backgrounds', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->string('mime_type', 40);
            $table->unsignedInteger('bytes');
            $table->timestamps();
        });
        foreach (DB::table('focus_rooms')->get() as $room) {
            if (!$room->media_room) DB::table('focus_rooms')->where('id', $room->id)->update(['media_room' => (string) Str::uuid()]);
            foreach (json_decode($room->members, true) ?? [] as $userId) {
                if (!DB::table('users')->where('id', $userId)->exists()) continue;
                DB::table('focus_room_memberships')->insertOrIgnore([
                    'focus_room_id' => $room->id, 'user_id' => $userId, 'media_identity' => (string) Str::uuid(),
                    'joined_at' => $room->created_at ?? now(), 'last_seen_at' => now(),
                ]);
            }
            foreach (json_decode($room->messages ?? '[]', true) ?? [] as $message) {
                DB::table('focus_room_messages')->insertOrIgnore([
                    'id' => $message['id'] ?? (string) Str::uuid(), 'focus_room_id' => $room->id,
                    'name' => $message['name'] ?? 'Participant', 'text' => $message['text'] ?? '', 'created_at' => now(),
                ]);
            }
        }
        app(\App\Services\FixedStudyRooms::class)->ensure();
    }

    public function down(): void
    {
        Schema::dropIfExists('focus_camera_backgrounds');
        Schema::dropIfExists('focus_room_messages');
        Schema::dropIfExists('focus_room_memberships');
        Schema::table('focus_rooms', fn (Blueprint $table) => $table->dropColumn(['is_fixed', 'fixed_key', 'media_room', 'policy_revision']));
        // Keep host_id nullable: fixed rooms legitimately have no personal owner.
    }
};
