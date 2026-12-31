<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('plans', fn (Blueprint $table) => $table->json('features')->nullable());
        Schema::table('focus_rooms', function (Blueprint $table) {
            $table->foreignId('creator_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('visibility', 8)->default('private');
            $table->string('camera_policy', 8)->default('disabled');
            $table->timestamp('last_activity_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->index(['visibility', 'last_activity_at']);
        });
        DB::table('focus_rooms')->update(['creator_id' => DB::raw('host_id'), 'last_activity_at' => now()]);
    }

    public function down(): void
    {
        Schema::table('focus_rooms', function (Blueprint $table) {
            $table->dropIndex(['visibility', 'last_activity_at']);
            $table->dropConstrainedForeignId('creator_id');
            $table->dropColumn(['visibility', 'camera_policy', 'last_activity_at', 'expires_at']);
        });
        Schema::table('plans', fn (Blueprint $table) => $table->dropColumn('features'));
    }
};
