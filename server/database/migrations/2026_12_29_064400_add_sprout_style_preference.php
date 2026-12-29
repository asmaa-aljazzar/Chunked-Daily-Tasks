<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void { Schema::table('user_settings',fn(Blueprint $table)=>$table->json('sprout_style')->nullable()); }
    public function down(): void { Schema::table('user_settings',fn(Blueprint $table)=>$table->dropColumn('sprout_style')); }
};
