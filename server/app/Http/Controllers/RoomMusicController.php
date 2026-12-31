<?php

namespace App\Http\Controllers;

use App\Services\RoomMusicCatalog;

class RoomMusicController extends Controller
{
    public function show(string $track, RoomMusicCatalog $music)
    {
        return $music->play($track);
    }
}
