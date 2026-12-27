<?php

namespace App\Services;

use Illuminate\Support\Str;

class RoomMusicCatalog
{
    private const TYPES = ['mp3' => 'audio/mpeg', 'ogg' => 'audio/ogg', 'wav' => 'audio/wav'];

    public function tracks(): array
    {
        $directory = config('focus_music.directory', resource_path('focus-music'));
        $tracks = [];

        foreach (glob($directory.'/*') ?: [] as $file) {
            $name = basename($file);
            if (!preg_match('/\A[a-z0-9][a-z0-9-]*\.(mp3|ogg|wav)\z/', $name)
                || !is_file($file) || is_link($file) || filesize($file) === 0) {
                continue;
            }

            $tracks[] = [
                'id' => 'lofi-'.$name,
                'label' => Str::headline(pathinfo($name, PATHINFO_FILENAME)),
                'type' => 'audio',
                'category' => 'music',
                'premium' => false,
                'path' => '/api/focus-music/'.$name,
            ];
        }

        return $tracks;
    }

    public function play(string $name)
    {
        abort_unless(collect($this->tracks())->contains('id', 'lofi-'.$name), 404);
        $file = config('focus_music.directory', resource_path('focus-music')).'/'.$name;

        return response()->file($file, [
            'Content-Type' => self::TYPES[pathinfo($name, PATHINFO_EXTENSION)],
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
