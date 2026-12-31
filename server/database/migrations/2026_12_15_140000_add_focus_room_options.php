<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('focus_rooms', function (Blueprint $table) {
            $table->string('name', 70)->default('Study room');
            $table->unsignedTinyInteger('member_limit')->default(10);
            $table->json('task_lists')->nullable();
            $table->json('focus_tracking')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('focus_rooms', fn (Blueprint $table) => $table->dropColumn(['name', 'member_limit', 'task_lists', 'focus_tracking']));
    }
};
