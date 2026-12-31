<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('beta_access_requests', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->text('note')->nullable();
            $table->string('status', 20)->default('pending')->index();
            $table->unsignedTinyInteger('max_uses')->default(5);
            $table->unsignedTinyInteger('used_count')->default(0);
            $table->string('invite_hash', 64)->nullable()->unique();
            $table->timestamp('invite_expires_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('admitted_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('consumed_at')->nullable();
            $table->timestamps();
        });
        Schema::create('beta_access_admissions', function(Blueprint $table) {
            $table->id();
            $table->foreignId('beta_access_request_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->timestamps();
        });
    }
    public function down(): void { Schema::dropIfExists('beta_access_admissions'); Schema::dropIfExists('beta_access_requests'); }
};
