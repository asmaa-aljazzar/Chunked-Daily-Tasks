<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void { Schema::table('user_settings',fn(Blueprint $table)=>$table->string('decoration_falling_style',16)->default('burst')); }
    public function down(): void { Schema::table('user_settings',fn(Blueprint $table)=>$table->dropColumn('decoration_falling_style')); }
};
