<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::create('sprout_owned_items',function(Blueprint $table){
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('item_key',80);
            $table->timestamps();
            $table->unique(['user_id','item_key']);
        });
    }
    public function down(): void { Schema::dropIfExists('sprout_owned_items'); }
};
