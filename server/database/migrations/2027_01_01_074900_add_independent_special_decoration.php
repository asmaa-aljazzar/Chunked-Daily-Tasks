<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('user_settings', fn(Blueprint $table) => $table->foreignId('special_decoration_theme_id')->nullable()->constrained('themes')->nullOnDelete());
    }
    public function down(): void {
        Schema::table('user_settings', fn(Blueprint $table) => $table->dropConstrainedForeignId('special_decoration_theme_id'));
    }
};
