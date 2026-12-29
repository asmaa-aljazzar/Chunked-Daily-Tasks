<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('sprout_checkouts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('item_key',80);
            $table->uuid('request_key')->unique();
            $table->unsignedInteger('amount');
            $table->string('currency',3);
            $table->string('stripe_session_id')->unique();
            $table->string('stripe_payment_intent')->nullable()->unique();
            $table->text('url');
            $table->timestamp('expires_at');
            $table->string('status',20)->default('pending');
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
            $table->index(['user_id','item_key','status']);
        });
    }
    public function down(): void { Schema::dropIfExists('sprout_checkouts'); }
};
