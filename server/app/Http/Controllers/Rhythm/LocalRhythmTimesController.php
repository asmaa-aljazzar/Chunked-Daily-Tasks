<?php

namespace App\Http\Controllers\Rhythm;

use App\Http\Controllers\Controller;
use App\Services\LocalRhythmTimes;
use App\Support\ActivityDays;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class LocalRhythmTimesController extends Controller
{
    public function locations(Request $request)
    {
        $data = $request->validate(['country' => 'sometimes|required|string|max:100']);
        $country = $data['country'] ?? null;
        try {
            return ['options' => Cache::remember('rhythm-locations:'.hash('sha256', $country ?? 'all'), now()->addWeek(), function () use ($country) {
                $client = Http::acceptJson()->connectTimeout(3)->timeout(8);
                $response = $country
                    ? $client->post('https://countriesnow.space/api/v0.1/countries/cities', ['country' => $country])
                    : $client->get('https://countriesnow.space/api/v0.1/countries/positions');
                if (! $response->successful() || $response->json('error') !== false || ! is_array($response->json('data'))) {
                    throw new \RuntimeException('Location lookup unavailable.');
                }
                $options = $country ? $response->json('data') : array_column($response->json('data'), 'name');
                $options = array_values(array_unique(array_filter($options, fn ($name) => is_string($name) && trim($name) !== '')));
                sort($options, SORT_NATURAL | SORT_FLAG_CASE);
                if (! $options) throw new \RuntimeException('No locations found.');
                return $options;
            })];
        } catch (\Throwable) {
            throw ValidationException::withMessages(['country' => 'Could not load locations. Please try again.']);
        }
    }

    public function __invoke(Request $request, LocalRhythmTimes $service)
    {
        $data = $request->validate([
            ...LocalRhythmTimes::rules(),
            'local_times' => 'required|array:city,country,method,include_duha',
            'type' => 'required|in:prayer,time_of_day',
            'date' => 'sometimes|required|date_format:Y-m-d',
        ]);
        return $service->calculate($data['type'], $data['local_times'], $data['date'] ?? ActivityDays::today($request->user())->toDateString());
    }
}
