<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class RoomCode
{
    public static function generate(): string
    {
        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) $code .= chr(random_int(65, 90));
        } while (DB::table('focus_rooms')->where('join_code', $code)->exists());
        return $code;
    }
}
