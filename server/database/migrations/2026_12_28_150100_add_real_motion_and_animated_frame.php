<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
    public function up(): void
    {
        Schema::table('user_settings', fn (Blueprint $table) => $table->boolean('decoration_frame_animated')->default(false));
        $now = now();
        foreach ([
            ['name'=>'Firelight','motif'=>'fire','frame'=>'glow','primary_color'=>'#e77548','secondary_color'=>'#ffc470'],
            ['name'=>'Flowing water','motif'=>'water','frame'=>'orbit','primary_color'=>'#46a9b4','secondary_color'=>'#a3e4df'],
        ] as $design) {
            if (!DB::table('decorations')->whereNull('user_id')->where('name',$design['name'])->exists()) {
                DB::table('decorations')->insert([...$design,'user_id'=>null,'season'=>null,'is_active'=>true,'created_at'=>$now,'updated_at'=>$now]);
            }
        }
    }
    public function down(): void { Schema::table('user_settings', fn (Blueprint $table) => $table->dropColumn('decoration_frame_animated')); }
};
