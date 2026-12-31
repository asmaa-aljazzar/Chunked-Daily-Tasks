<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void { Schema::table('user_settings', fn(Blueprint $table) => $table->json('event_appearance_choices')->nullable()); }
    public function down(): void { Schema::table('user_settings', fn(Blueprint $table) => $table->dropColumn('event_appearance_choices')); }
};
