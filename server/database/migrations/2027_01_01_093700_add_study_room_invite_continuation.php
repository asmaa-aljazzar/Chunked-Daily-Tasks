<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('beta_access_requests', fn (Blueprint $table) => $table->string('focus_room_invite', 40)->nullable());
        Schema::table('users', fn (Blueprint $table) => $table->string('pending_focus_invite', 40)->nullable());
    }

    public function down(): void
    {
        Schema::table('beta_access_requests', fn (Blueprint $table) => $table->dropColumn('focus_room_invite'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('pending_focus_invite'));
    }
};
