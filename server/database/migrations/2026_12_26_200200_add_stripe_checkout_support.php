<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('plans', fn (Blueprint $table) => $table->string('stripe_price_id')->nullable()->unique());
        Schema::table('subscriptions', function (Blueprint $table) { $table->string('provider_subscription_id')->nullable()->unique(); $table->string('stripe_customer_id')->nullable(); });
        Schema::create('billing_checkouts', function (Blueprint $table) {
            $table->uuid('request_key')->primary(); $table->foreignId('user_id')->constrained()->cascadeOnDelete(); $table->foreignId('plan_id')->constrained()->restrictOnDelete();
            $table->string('stripe_session_id')->nullable()->unique(); $table->text('url')->nullable(); $table->timestamp('expires_at')->nullable(); $table->timestamps();
        });
        Schema::create('billing_events', function (Blueprint $table) { $table->string('id')->primary(); $table->timestamp('processed_at')->nullable(); $table->timestamps(); });
    }
    public function down(): void
    {
        Schema::dropIfExists('billing_events'); Schema::dropIfExists('billing_checkouts');
        Schema::table('subscriptions', fn (Blueprint $table) => $table->dropColumn(['provider_subscription_id', 'stripe_customer_id']));
        Schema::table('plans', fn (Blueprint $table) => $table->dropColumn('stripe_price_id'));
    }
};
