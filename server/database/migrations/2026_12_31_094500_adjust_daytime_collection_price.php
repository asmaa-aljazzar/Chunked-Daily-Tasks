<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
    public function up(): void {
        // Preserve immutable checkout orders and permanent ownership.
        DB::table('themes')->where('special_key','daytime')->where('access_tier','individual')->update(['price_minor'=>1699]);
    }
    public function down(): void {
        // Preserve later administrator prices.
    }
};
