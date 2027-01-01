<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::table('user_settings', function (Blueprint $table) {
            $table->boolean('show_chunk_remaining_time')->default(false);
            $table->string('daytime_mode', 8)->default('auto');
        });
    }
    public function down(): void {
        Schema::table('user_settings', fn (Blueprint $table) => $table->dropColumn(['show_chunk_remaining_time', 'daytime_mode']));
    }
};
