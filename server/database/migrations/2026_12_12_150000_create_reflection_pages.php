<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reflection_pages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('written_on');
            $table->string('title', 120);
            $table->string('font', 20);
            $table->string('ink', 12);
            $table->json('content');
            $table->string('preview', 240);
            $table->boolean('ai_allowed')->default(false);
            $table->timestamps();
            $table->index(['user_id', 'written_on', 'id']);
        });
        Schema::table('user_settings', function (Blueprint $table) {
            $table->string('reflection_ai_mode', 12)->default('ask');
        });

        DB::table('reflections')->whereNotNull('note')->where('note', '!=', '')
            ->select('id', 'user_id', 'to_date', 'note', 'created_at', 'updated_at')
            ->chunkById(100, function ($notes) {
                foreach ($notes as $note) {
                    DB::table('reflection_pages')->insert([
                        'user_id' => $note->user_id,
                        'written_on' => $note->to_date,
                        'title' => '',
                        'font' => 'handwriting',
                        'ink' => 'theme',
                        'content' => json_encode([['type' => 'text', 'text' => $note->note, 'bold' => false]], JSON_THROW_ON_ERROR),
                        'preview' => mb_substr($note->note, 0, 240),
                        'created_at' => $note->created_at,
                        'updated_at' => $note->updated_at,
                    ]);
                }
            });
    }

    public function down(): void
    {
        Schema::dropIfExists('reflection_pages');
        Schema::table('user_settings', fn (Blueprint $table) => $table->dropColumn('reflection_ai_mode'));
    }
};
