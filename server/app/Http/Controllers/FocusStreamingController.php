<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class FocusStreamingController extends Controller
{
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
