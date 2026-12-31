<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class FocusSoundController extends Controller
{
    public function index(Request $request): array
    {
        $premium = $request->user()->hasPremiumFeatureAccess();
        return ['sounds' => [
            ['id' => 'window-rain', 'label' => 'Soft window rain', 'type' => 'audio', 'premium' => false, 'path' => '/api/focus-sounds/window-rain'],
            ['id' => 'forest-wind', 'label' => 'Forest breeze', 'type' => 'audio', 'premium' => true,
                'path' => $premium ? '/api/focus-sounds/forest-wind' : null],
            ['id' => 'fireplace', 'label' => 'Fireplace', 'type' => 'audio', 'premium' => false, 'path' => '/api/focus-sounds/fireplace'],
            ['id' => 'ghibli-symphonic', 'label' => 'Studio Ghibli · A Symphonic Celebration', 'type' => 'spotify',
                'premium' => false, 'url' => 'https://open.spotify.com/embed/album/561qUZZO6f2sILHUMlXmlM', 'expanded' => true],
            ['id' => 'spirited-away', 'label' => 'Studio Ghibli · Spirited Away', 'type' => 'spotify',
                'premium' => false, 'url' => 'https://open.spotify.com/embed/album/766a5fKJYFy9ii4Kz2bQy9', 'expanded' => true],
            ...app(\App\Services\RoomMusicCatalog::class)->tracks(),
        ]];
    }

    public function play(Request $request, string $sound)
    {
        abort_if($sound === 'forest-wind' && !$request->user()->hasPremiumFeatureAccess(), 403);
        return response()->file(resource_path("focus-sounds/{$sound}.wav"), [
            'Content-Type' => 'audio/wav',
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
