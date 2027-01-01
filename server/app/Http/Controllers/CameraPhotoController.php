<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class CameraPhotoController extends Controller
{
    private const PER_PAGE = 24;
    private const MAX_PAGE = 50;
    // Wikimedia may round the requested 1200px to a standard 1280px thumbnail.
    private const MAX_THUMB_WIDTH = 1280;
    private const BASE_URL = 'https://commons.wikimedia.org/w/api.php';
    private const IMAGE_HOSTS = ['upload.wikimedia.org', 'thumb.wikimedia.org'];
    // Verified Commons file titles, curated for the no-search gallery.
    private const CURATED_TITLES = [
        'File:Yosemite Valley, View from Glacier Point, Yosemite National Park.jpg',
        'File:Zion National Park - HCP - October 03, 2022 - 102 - The Watchman Trail.jpg',
        "File:Zion National Park - HCP - October 02, 2022 - 005 - Pa'rus Trail.jpg",
        'File:Zion Landscape. (51386338695).jpg',
        'File:Zion national park.jpg',
        'File:Geography Zion National Park.jpg',
    ];
    private const PD_LICENSES = ['Public domain', 'Public Domain Mark 1.0'];
    private const CC0_LICENSES = ['CC0', 'CC0 1.0'];
    private const CC0_URLS = [
        'https://creativecommons.org/publicdomain/zero/1.0/',
        'http://creativecommons.org/publicdomain/zero/1.0/',
        'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
        'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
    ];

    public function index(Request $request)
    {
        $input = $request->validate([
            'query' => ['nullable', 'string', 'max:80', 'regex:/^[^\p{C}]*$/u'],
            'page' => ['nullable', 'integer', 'min:1', 'max:'.self::MAX_PAGE],
        ]);
        // Treat search text as literal words; users cannot supply MediaWiki search modifiers.
        $query = mb_strtolower(trim(preg_replace('/[^\p{L}\p{N}]+/u', ' ', $input['query'] ?? '') ?? ''));
        $curated = $query === '';
        if (!$curated && !preg_match('/\b(?:photograph|photo|photography)\b/u', $query)) $query .= ' photograph';
        $page = (int) ($input['page'] ?? 1);

        if ($curated && $page > 1) return response()->json(['photos' => [], 'has_more' => false])->header('Cache-Control', 'private, no-store');
        $cacheKey = $curated ? 'camera:commons:curated:v1' : 'camera:commons:search:v1:'.hash('sha256', $query.':'.$page);
        $result = Cache::remember($cacheKey, now()->addDay(), function () use ($query, $page, $curated) {
            // Direct title queries avoid the separate Commons CirrusSearch service.
            $data = $this->fetch($curated ? ['titles' => implode('|', self::CURATED_TITLES)] : [
                'generator' => 'search',
                'gsrnamespace' => 6,
                'gsrsearch' => $query.' filetype:bitmap',
                'gsrlimit' => self::PER_PAGE,
                'gsroffset' => ($page - 1) * self::PER_PAGE,
            ]);

            $items = data_get($data, 'query.pages', []);
            abort_unless(is_array($items), 503, 'The photo gallery could not load. Try again.');
            $photos = [];
            foreach (array_slice($items, 0, self::PER_PAGE) as $item) {
                if ($photo = $this->normalize($item)) {
                    $photos[$photo['id']] = $photo;
                    Cache::put($this->photoCacheKey($photo['id']), $photo, now()->addDay());
                }
            }

            return [
                'photos' => array_values($photos),
                'has_more' => !$curated && $page < self::MAX_PAGE && is_int(data_get($data, 'continue.gsroffset')),
            ];
        });

        return response()->json($result)->header('Cache-Control', 'private, no-store');
    }

    public function show(string $id)
    {
        $photo = Cache::remember($this->photoCacheKey($id), now()->addDay(), function () use ($id) {
            $data = $this->fetch(['pageids' => $id]);
            $items = data_get($data, 'query.pages', []);
            $item = is_array($items) ? ($items[0] ?? null) : null;
            $photo = $this->normalize($item);
            abort_unless($photo && (string) $photo['id'] === $id, 404, 'This photo is no longer available.');
            return $photo;
        });
        return response()->json($photo)->header('Cache-Control', 'private, no-store');
    }

    private function photoCacheKey(int|string $id): string
    {
        return 'camera:commons:photo:v1:'.$id;
    }

    private function fetch(array $query): array
    {
        // Protect the shared anonymous endpoint as well as the per-account route limit.
        abort_if(RateLimiter::tooManyAttempts('camera:commons:minute', 60), 429, 'Photo search is temporarily busy. Try again later.');
        RateLimiter::hit('camera:commons:minute', 60);

        try {
            $response = Http::acceptJson()->withHeaders(['User-Agent' => 'Chunked/1.0 (https://13.50.105.47)'])
                ->connectTimeout(3)->timeout(8)->withoutRedirecting()->get(self::BASE_URL, $query + [
                    'action' => 'query',
                    'prop' => 'imageinfo',
                    'iiprop' => 'url|size|mime|extmetadata',
                    'iiurlwidth' => 1200,
                    'format' => 'json',
                    'formatversion' => 2,
                    'maxlag' => 5,
                ]);
        } catch (ConnectionException) {
            abort(503, 'The photo gallery could not connect. Try again.');
        }

        abort_if($response->status() === 429, 429, 'Photo search is temporarily busy. Try again later.');
        $data = $response->json();
        abort_unless($response->successful() && is_array($data) && !isset($data['error']), 503, 'The photo gallery could not load. Try again.');
        return $data;
    }

    private function normalize(mixed $item): ?array
    {
        if (!is_array($item) || ($item['ns'] ?? null) !== 6) return null;
        $id = $item['pageid'] ?? null;
        if (!is_int($id) || $id <= 0 || $id > 999999999999999) return null;
        $info = $item['imageinfo'][0] ?? null;
        if (!is_array($info) || !in_array($info['mime'] ?? null, ['image/jpeg', 'image/png', 'image/webp'], true)) return null;
        $width = $info['width'] ?? 0;
        $height = $info['height'] ?? 0;
        $thumbWidth = $info['thumbwidth'] ?? 0;
        $thumbHeight = $info['thumbheight'] ?? 0;
        if (!is_int($width) || !is_int($height) || $height <= 0 || $width < $height ||
            !is_int($thumbWidth) || !is_int($thumbHeight) || $thumbWidth > self::MAX_THUMB_WIDTH || $thumbHeight <= 0 || $thumbWidth < $thumbHeight) return null;

        // No attribution-dependent licenses: other camera participants may not see the credit.
        $license = data_get($info, 'extmetadata.LicenseShortName.value');
        $copyrighted = data_get($info, 'extmetadata.Copyrighted.value');
        $restrictions = data_get($info, 'extmetadata.Restrictions.value', '');
        $licenseUrl = data_get($info, 'extmetadata.LicenseUrl.value');
        $publicDomain = in_array($license, self::PD_LICENSES, true) && $copyrighted === 'False';
        // Commons can mark a CC0 work copyrighted despite its express rights waiver.
        $cc0 = in_array($license, self::CC0_LICENSES, true) && in_array($licenseUrl, self::CC0_URLS, true);
        if ((!$publicDomain && !$cc0) ||
            !is_string($restrictions) || trim(strip_tags($restrictions)) !== '') return null;

        $url = $this->allowedUrl($info['thumburl'] ?? null, self::IMAGE_HOSTS);
        $source = $this->allowedUrl($info['descriptionurl'] ?? null, ['commons.wikimedia.org']);
        if (!$url || !$source || !str_starts_with(parse_url($source, PHP_URL_PATH) ?? '', '/wiki/File:')) return null;
        $path = parse_url($url, PHP_URL_PATH) ?? '';
        if (!str_starts_with($path, '/wikipedia/commons/') && !str_starts_with($path, '/commons/')) return null;
        $name = $this->cleanText($item['title'] ?? null, 180);
        $title = Str::of($name)->after('File:')->replace('_', ' ')->replaceMatches('/\.(?:jpe?g|png|webp)$/i', '')->trim()->toString();
        $photographer = $this->cleanText(data_get($info, 'extmetadata.Artist.value'), 100);

        return [
            'id' => $id,
            'title' => $title ?: 'Landscape photo',
            'photographer' => $photographer ?: 'Wikimedia Commons',
            'photographer_url' => $source,
            'source_url' => $source,
            'thumbnail' => $url,
            'url' => $url,
        ];
    }

    private function allowedUrl(mixed $value, array $hosts): ?string
    {
        if (!is_string($value) || strlen($value) > 2048 || filter_var($value, FILTER_VALIDATE_URL) === false) return null;
        $parts = parse_url($value);
        if (!$parts || ($parts['scheme'] ?? '') !== 'https' || !in_array(strtolower($parts['host'] ?? ''), $hosts, true) ||
            isset($parts['user']) || isset($parts['pass']) || isset($parts['port']) || isset($parts['fragment'])) return null;
        return $value;
    }

    private function cleanText(mixed $value, int $limit): string
    {
        if (!is_string($value)) return '';
        return mb_substr(trim(preg_replace('/\p{C}/u', '', html_entity_decode(strip_tags($value), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? ''), 0, $limit);
    }
}
