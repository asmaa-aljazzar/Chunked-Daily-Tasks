<?php

namespace App\Services;

use Illuminate\Support\Str;

class RoomMusicCatalog
{
    private const TYPES = ['mp3' => 'audio/mpeg', 'ogg' => 'audio/ogg', 'wav' => 'audio/wav'];

    // Only verified originals and vintage recordings receive this metadata.
    private const DETAILS = [
        'moonlit-dragon.wav' => ['genre' => 'lofi', 'original' => true, 'icon' => 'dragon'],
        'rainy-notebook.wav' => ['genre' => 'lofi', 'original' => true, 'icon' => 'coffee'],
        'sunlit-cafe.wav' => ['genre' => 'lofi', 'original' => true, 'icon' => 'sun'],
        'window-seat.wav' => ['genre' => 'lofi', 'original' => true, 'icon' => 'image'],
        'night-train.wav' => ['genre' => 'lofi', 'original' => true, 'icon' => 'moon'],
        'cloud-library.wav' => ['genre' => 'lofi', 'original' => true, 'icon' => 'book'],
        'tiger-rag-1918.ogg' => [
            'label' => 'Tiger Rag (1918)', 'genre' => 'jazz', 'icon' => 'music',
            'artist' => 'Original Dixieland Jazz Band',
            'rights' => 'Public domain (US)',
            'source_url' => 'https://commons.wikimedia.org/wiki/File:Tiger_Rag_ODJB.ogg',
        ],
        'st-louis-blues-1921.ogg' => [
            'label' => 'St. Louis Blues (1921)', 'genre' => 'jazz', 'icon' => 'music',
            'artist' => 'Original Dixieland Jazz Band and Al Bernard - W. C. Handy',
            'rights' => 'Public domain (US)',
            'source_url' => 'https://commons.wikimedia.org/wiki/File:OriginalDixielandJazzBandwithAlBernard_StLouisBlues.ogg',
        ],
    ];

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
                'version' => filemtime($file).'-'.filesize($file),
                ...(self::DETAILS[$name] ?? []),
            ];
        }

        return $tracks;
    }

    public function play(string $name)
    {
        abort_unless(preg_match('/\A[a-z0-9][a-z0-9-]*\.(mp3|ogg|wav)\z/', $name), 404);
        $file = config('focus_music.directory', resource_path('focus-music')).'/'.$name;
        abort_unless(is_file($file) && !is_link($file) && filesize($file) > 0, 404);

        // Free local tracks are served as byte ranges and versioned by file
        // changes, so the browser can reuse downloaded bytes. Authentication
        // is still required; never cache in a shared proxy.
        return response()->file($file, [
            'Content-Type' => self::TYPES[pathinfo($name, PATHINFO_EXTENSION)],
            'Cache-Control' => 'private, max-age=86400',
            'Vary' => 'Cookie, Authorization',
            'X-Content-Type-Options' => 'nosniff',
        ])->setPrivate()->setMaxAge(86400)->setAutoLastModified();
    }
}
