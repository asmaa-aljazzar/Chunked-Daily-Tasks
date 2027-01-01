<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class FocusStreamingController extends Controller
{
    /** Fetch public titles only; never fetch audio, video or private playlist contents. */
    public function metadata(Request $request)
    {
        $input = $request->validate([
            'videos' => 'sometimes|array|list|max:12', 'videos.*' => 'string|regex:/^[A-Za-z0-9_-]{11}$/',
            'playlists' => 'sometimes|array|list|max:12', 'playlists.*' => 'string|regex:/^[A-Za-z0-9_-]{2,150}$/',
        ]);
        $key = config('services.youtube.key');
        $results = [];
        foreach (['videos', 'playlists'] as $kind) {
            $ids = array_values(array_unique($input[$kind] ?? []));
            if (!$ids) continue;
            sort($ids);
            if (is_string($key) && trim($key) !== '') {
                $titles = Cache::remember('focus:youtube-title:'.$kind.':'.hash('sha256', implode(',', $ids)), now()->addHours(6), function () use ($key, $kind, $ids) {
                    try {
                        $response = Http::acceptJson()->connectTimeout(2)->timeout(5)->get('https://www.googleapis.com/youtube/v3/'.$kind, ['key' => $key, 'part' => 'snippet', 'id' => implode(',', $ids)]);
                        if (!$response->successful()) return [];
                        return collect($response->json('items', []))->filter(fn ($item) => in_array($item['id'] ?? null, $ids, true))->mapWithKeys(fn ($item) => [$item['id'] => mb_substr(trim((string) data_get($item, 'snippet.title', '')), 0, 100)])->filter()->all();
                    } catch (ConnectionException) { return []; }
                });
                foreach ($titles as $id => $title) $results[$kind.':'.$id] = $title;
            }
            // No configured key: try small, bounded public oEmbed metadata requests.
            $missing = array_slice(array_values(array_filter($ids, fn ($id) => !isset($results[$kind.':'.$id]))), 0, 6);
            foreach ($missing as $id) {
                $title = Cache::remember('focus:youtube-oembed-title:'.$kind.':'.$id, now()->addHours(2), function () use ($kind, $id) {
                    try {
                        $url = $kind === 'videos' ? 'https://www.youtube.com/watch?v='.$id : 'https://www.youtube.com/playlist?list='.$id;
                        $response = Http::acceptJson()->connectTimeout(1)->timeout(2)->withoutRedirecting()->get('https://www.youtube.com/oembed', ['url' => $url, 'format' => 'json']);
                        return $response->successful() ? mb_substr(trim((string) $response->json('title', '')), 0, 100) : '';
                    } catch (ConnectionException) { return ''; }
                });
                if ($title !== '') $results[$kind.':'.$id] = $title;
            }
        }
        return response()->json(['titles' => (object) $results])->header('Cache-Control', 'private, no-store');
    }

    /** Public playlist entries (metadata only), with provider pagination. */
    public function playlist(Request $request)
    {
        $data = $request->validate([
            'id' => 'required|string|regex:/^[A-Za-z0-9_-]{2,150}$/',
            'page_token' => 'nullable|string|max:256',
        ]);
        $key = config('services.youtube.key');
        abort_unless(is_string($key) && trim($key) !== '', 503, 'YouTube playlist metadata requires developer setup.');
        $id = $data['id'];
        $token = $data['page_token'] ?? '';
        $result = Cache::remember('focus:youtube-playlist:'.hash('sha256', $id.':'.$token), now()->addMinutes(10), function () use ($key,$id,$token) {
            try {
                $query = ['key'=>$key,'part'=>'snippet,contentDetails','playlistId'=>$id,'maxResults'=>50];
                if ($token !== '') $query['pageToken'] = $token;
                $response = Http::acceptJson()->connectTimeout(3)->timeout(8)->get('https://www.googleapis.com/youtube/v3/playlistItems', $query);
            } catch (ConnectionException) { abort(503, 'YouTube playlist could not load. Try again.'); }
            abort_if(in_array($response->status(),[403,404],true), 404, 'This YouTube playlist is not publicly available.');
            abort_unless($response->successful(), 502, 'YouTube playlist could not load.');
            $entries = collect($response->json('items',[]))->map(function ($item) {
                $id = data_get($item,'contentDetails.videoId');
                $position = data_get($item,'snippet.position');
                $title = mb_substr(trim((string)data_get($item,'snippet.title','')),0,200);
                if (!is_string($id) || !preg_match('/^[A-Za-z0-9_-]{11}$/',$id) || !is_numeric($position)) return null;
                return ['id'=>$id,'position'=>(int)$position,'title'=>$title,'available'=>!in_array(strtolower($title),['private video','deleted video'],true)];
            })->filter()->values()->all();
            return ['entries'=>$entries,'total'=>(int)$response->json('pageInfo.totalResults',count($entries)),'next_page_token'=>$response->json('nextPageToken')];
        });
        return response()->json($result)->header('Cache-Control','private, no-store');
    }

    public function youtube(Request $request)
    {
        $data = $request->validate(['q' => ['required','string','min:1','max:100']]);
        $key = config('services.youtube.key');
        abort_unless(is_string($key) && trim($key) !== '', 503,
            'YouTube search requires developer setup. You can still use a YouTube link in Custom.');
        $query = trim($data['q']);
        abort_if($query === '', 422, 'Enter a search term.');

        // Search metadata only, never retrieve or cache any YouTube audio or video.
        $result = Cache::remember('focus:youtube-search:'.hash('sha256', mb_strtolower($query)), now()->addMinutes(5), function () use ($key,$query) {
            try {
                $response = Http::acceptJson()->connectTimeout(3)->timeout(8)->get('https://www.googleapis.com/youtube/v3/search', [
                'key'=>$key, 'part'=>'snippet', 'type'=>'video', 'videoEmbeddable'=>'true',
                'maxResults'=>8, 'q'=>$query,
            ]);
            } catch (ConnectionException $exception) {
                abort(503, 'YouTube search took too long or could not connect. Try again, or use a link in Custom.');
            }
            abort_if($response->status() === 429 || $response->status() === 403, 503, 'YouTube search is unavailable or the quota has been reached.');
            abort_unless($response->successful(), 502, 'YouTube search could not load.');
            return collect($response->json('items', []))->map(function ($item) {
                $id = data_get($item,'id.videoId');
                if (!is_string($id) || !preg_match('/\A[A-Za-z0-9_-]{11}\z/', $id)) return null;
                return ['id'=>$id,'kind'=>'video','label'=>html_entity_decode((string)data_get($item,'snippet.title',''),ENT_QUOTES,'UTF-8'),
                    'artist'=>html_entity_decode((string)data_get($item,'snippet.channelTitle',''),ENT_QUOTES,'UTF-8'),
                    'url'=>'https://www.youtube.com/watch?v='.$id];
            })->filter()->values()->all();
        });
        return response()->json(['results'=>$result])->header('Cache-Control','private, no-store');
    }
}
