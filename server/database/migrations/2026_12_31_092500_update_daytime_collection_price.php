<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
    public function up(): void {
        // Existing checkout orders and customer ownership are intentionally untouched.
        DB::table('themes')->where('special_key','daytime')->where('access_tier','individual')->update(['price_minor'=>1500]);
    }
    public function down(): void {
        // Do not overwrite subsequent administrator pricing changes.
    }
};
