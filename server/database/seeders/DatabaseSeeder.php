<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Catalog only. Demo accounts and personal seed data are deliberately
        // available only through their explicit local-only seeders.
        $this->call(BetaCatalogSeeder::class);
    }
}
