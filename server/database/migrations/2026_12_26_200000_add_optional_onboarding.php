<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('onboarding_answers', function (Blueprint $table) {
            $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('question_key', 50); $table->json('answer'); $table->timestamps();
            $table->unique(['user_id', 'question_key']);
        });
        Schema::table('user_settings', function (Blueprint $table) { $table->boolean('onboarding_ai_allowed')->default(false); $table->timestamp('onboarding_skipped_at')->nullable(); });
    }
    public function down(): void
    {
        Schema::dropIfExists('onboarding_answers');
        Schema::table('user_settings', fn (Blueprint $table) => $table->dropColumn(['onboarding_ai_allowed', 'onboarding_skipped_at']));
    }
};
