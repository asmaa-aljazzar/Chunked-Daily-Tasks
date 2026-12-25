<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('day_structures', fn (Blueprint $table) => $table->unsignedTinyInteger('color_degree')->nullable());
        Schema::table('user_settings', function (Blueprint $table) {
            $table->string('birthday', 5)->nullable();
            $table->boolean('birthday_mode')->default(false);
            $table->boolean('birthday_onboarding_seen')->default(false);
            $table->unsignedSmallInteger('birthday_greeted_year')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('day_structures', fn (Blueprint $table) => $table->dropColumn('color_degree'));
        Schema::table('user_settings', fn (Blueprint $table) => $table->dropColumn([
            'birthday', 'birthday_mode', 'birthday_onboarding_seen', 'birthday_greeted_year',
        ]));
    }
};
