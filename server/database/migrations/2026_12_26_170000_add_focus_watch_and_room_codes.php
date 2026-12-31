<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('focus_rooms', function (Blueprint $table) {
            $table->string('join_code', 6)->nullable()->unique();
            $table->json('watch_state')->nullable();
        });
        DB::table('focus_rooms')->orderBy('id')->chunkById(100, function ($rooms) {
            foreach ($rooms as $room) DB::table('focus_rooms')->where('id', $room->id)->update(['join_code' => \App\Services\RoomCode::generate()]);
        });
        Schema::create('focus_watch_preferences', function (Blueprint $table) {
            $table->foreignId('user_id')->primary()->constrained()->cascadeOnDelete();
            $table->json('state');
            $table->timestamps();
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('focus_watch_preferences');
        Schema::table('focus_rooms', function (Blueprint $table) { $table->dropUnique(['join_code']); $table->dropColumn(['join_code', 'watch_state']); });
    }
};
