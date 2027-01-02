<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class FocusWatch
{
    public function visible(?array $state, User $owner, bool $sharedRoom = false): ?array
    {
        if (!$state) return null;
        $entitlements = app(PlanEntitlements::class);
        $limits = $sharedRoom ? $entitlements->roomWatch($owner) : $entitlements->forUser($owner)['watch'];
        $items = array_values(array_slice(array_filter($state['items'] ?? [], fn ($item) => $limits['playlists'] || !str_contains($item['url'], 'list=')), 0, $limits['max_videos']));
        $selected = $state['items'][$state['index'] ?? 0]['url'] ?? null;
        $index = array_search($selected, array_column($items, 'url'), true);
        return [...$state, 'items' => $items, 'index' => $index === false ? 0 : $index, 'playing' => $index === false ? false : $state['playing']];
    }

    public function validate(array $input, User $owner, bool $sharedRoom = false): array
    {
        $entitlements = app(PlanEntitlements::class);
        $limits = $sharedRoom ? $entitlements->roomWatch($owner) : $entitlements->forUser($owner)['watch'];
        $value = Validator::make($input, [
            'items' => 'present|array|list|max:50', 'items.*.url' => 'required|string|max:2048',
            'items.*.label' => 'sometimes|string|max:100', 'index' => 'sometimes|integer|min:0|max:49',
            'position' => 'sometimes|numeric|min:0|max:86400', 'playing' => 'sometimes|boolean', 'auto_advance'=>'sometimes|boolean', 'enabled' => 'sometimes|boolean', 'playlist_index' => 'sometimes|integer|min:0|max:4999',
        ])->validate();
        if (count($value['items']) > $limits['max_videos']) throw ValidationException::withMessages(['items' => 'Multiple videos are included with Premium.']);
        $items = [];
        foreach ($value['items'] as $item) {
            $url = parse_url($item['url']);
            if (($url['scheme'] ?? '') !== 'https' || isset($url['user']) || isset($url['pass']) || !in_array($url['host'] ?? '', ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com', 'youtu.be'], true)) throw ValidationException::withMessages(['items' => 'Use a public YouTube video or playlist link.']);
            parse_str($url['query'] ?? '', $query);
            $parts = explode('/', trim($url['path'] ?? '', '/'));
            $id = ($url['host'] ?? '') === 'youtu.be' ? ($parts[0] ?? '') : ($query['v'] ?? (in_array($parts[0] ?? '', ['embed', 'shorts', 'live'], true) ? ($parts[1] ?? '') : ''));
            $list = $query['list'] ?? '';
            if (!is_string($id) || !is_string($list)) throw ValidationException::withMessages(['items' => 'Use a valid YouTube video or playlist link.']);
            if ($list && preg_match('/^[A-Za-z0-9_-]{2,150}$/', $list)) {
                if (!$limits['playlists']) throw ValidationException::withMessages(['items' => 'YouTube playlists are included with Premium.']);
                $target = 'https://www.youtube-nocookie.com/embed/videoseries?list='.$list;
            } elseif (preg_match('/^[A-Za-z0-9_-]{11}$/', $id)) $target = 'https://www.youtube-nocookie.com/embed/'.$id;
            else throw ValidationException::withMessages(['items' => 'Use a valid YouTube video or playlist link.']);
            $items[] = ['url' => $target, 'type' => 'youtube', 'label' => trim($item['label'] ?? '') ?: ($list ? 'YouTube playlist' : 'YouTube video')];
        }
        return ['items' => $items, 'index' => min((int) ($value['index'] ?? 0), max(0, count($items) - 1)),
            'position' => (float) ($value['position'] ?? 0), 'auto_advance' => (bool) ($value['auto_advance'] ?? true), 'playlist_index' => (int) ($value['playlist_index'] ?? 0), 'enabled' => (bool) ($value['enabled'] ?? count($items) > 0), 'playing' => (bool) ($value['playing'] ?? false) && ($value['enabled'] ?? true), 'updated_at' => now()->getTimestampMs()];
    }
}
