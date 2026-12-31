<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('subscriptions', fn (Blueprint $table) => $table->enum('provider',['stripe','orange_money','paypal'])->nullable()->change());
        Schema::create('paypal_checkouts', function (Blueprint $table) {
            $table->uuid('request_key')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('plan_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('item_key',80)->nullable();
            $table->string('remote_plan_id')->nullable();
            $table->string('interval',10)->nullable();
            $table->unsignedInteger('amount');
            $table->string('currency',3)->default('USD');
            $table->string('remote_id')->unique();
            $table->string('capture_id')->nullable()->unique();
            $table->text('url');
            $table->string('status',20)->default('pending');
            $table->timestamp('expires_at');
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
            $table->index(['user_id','item_key','status']);
        });
    }
    public function down(): void
    {
        // Avoid silently deleting subscriptions or ownership from a rollback.
        if (\Illuminate\Support\Facades\DB::table('subscriptions')->where('provider','paypal')->exists()) throw new \RuntimeException('Remove or migrate PayPal subscription records before rollback.');
        Schema::dropIfExists('paypal_checkouts');
        Schema::table('subscriptions', fn (Blueprint $table) => $table->enum('provider',['stripe','orange_money'])->nullable()->change());
    }
};
