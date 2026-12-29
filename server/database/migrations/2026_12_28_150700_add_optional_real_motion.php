<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void { Schema::table('user_settings',fn(Blueprint $t)=>$t->boolean('decoration_real_motion')->default(false)); }
    public function down(): void { Schema::table('user_settings',fn(Blueprint $t)=>$t->dropColumn('decoration_real_motion')); }
};
