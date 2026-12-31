<?php

namespace App\Services;

use App\Models\DayStructure;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class LocalRhythmTimes
{
    public static function rules(): array
    {
        return [
            'local_times' => 'sometimes|nullable|array:city,country,method,include_duha',
            'local_times.city' => 'required_with:local_times|string|max:100',
            'local_times.country' => 'required_with:local_times|string|max:100',
            'local_times.method' => 'required_with:local_times|integer|in:0,1,2,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23',
            'local_times.include_duha' => 'sometimes|boolean',
        ];
    }

    public function calculate(string $type, array $location, string $date): array
    {
        abort_unless(in_array($type, ['prayer', 'time_of_day'], true), 422, 'Local times are available for Prayer periods and A gentle day.');
        $query = array_intersect_key($location, array_flip(['city', 'country', 'method']));
        $key = 'local-rhythm:'.hash('sha256', json_encode([$query, $date]));
        try {
            $data = Cache::remember($key, now()->addDay(), function () use ($query, $date) {
                $response = Http::acceptJson()->connectTimeout(3)->timeout(8)
                    ->get('https://api.aladhan.com/v1/timingsByCity/'.CarbonImmutable::parse($date)->format('d-m-Y'), $query);
                $data = $response->json('data');
                if (! $response->successful() || ! is_array($data) || ! isset($data['timings'], $data['meta']['timezone'])) {
                    throw new \RuntimeException('Invalid prayer times response.');
                }
                foreach (['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as $name) {
                    if (! preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $data['timings'][$name] ?? '')) {
                        throw new \RuntimeException('Unavailable prayer time.');
                    }
                }
                return $data;
            });
            $boundaries = $type === 'prayer'
                ? ['Fajr' => 'Fajr', 'Dhuhr' => 'Dhuhr', 'Asr' => 'Asr', 'Maghrib' => 'Maghrib', 'Isha' => 'Isha']
                : ['Morning' => 'Sunrise', 'Afternoon' => 'Dhuhr', 'Evening' => 'Maghrib'];
            $names = array_keys($boundaries);
            if ($type === 'prayer' && ! empty($location['include_duha'])) {
                // A labelled planning estimate, rather than a supplied prayer time.
                $data['timings']['Duha'] = CarbonImmutable::createFromFormat('H:i', $data['timings']['Sunrise'])->addMinutes(20)->format('H:i');
                $boundaries = ['Fajr' => 'Fajr', 'Duha' => 'Duha', ...array_slice($boundaries, 1, null, true)];
                $names = array_keys($boundaries);
            }
            $starts = array_map(fn ($key) => $data['timings'][$key], array_values($boundaries));
            $chunks = [];
            foreach ($names as $index => $name) {
                $chunks[] = ['name' => $name, 'start_time' => $starts[$index], 'end_time' => $starts[($index + 1) % count($starts)]];
            }
            \App\Support\ChunkTimes::validate($chunks);
            return ['chunks' => $chunks, 'date' => $date, 'timezone' => $data['meta']['timezone']];
        } catch (\Throwable $exception) {
            throw ValidationException::withMessages(['local_times' => 'Could not load local times. Check your city and country, or try again later.']);
        }
    }

    // Resolve dates in responses, keeping chunk IDs and stored manual times intact.
    public function resolve(?DayStructure $rhythm, string $date, ?array $savedLocation = null): ?array
    {
        if (! $rhythm) return null;
        $data = $rhythm->toArray();
        // Older Prayer periods templates were saved without timings. If they still
        // contain only the standard untimed prayer chunks, use the account location.
        // Explicit manual times and customized chunk lists remain untouched.
        $standardPrayerNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
        $chunkNames = array_column($data['chunks'] ?? [], 'name');
        $untimed = !collect($data['chunks'] ?? [])->contains(fn ($chunk) => !empty($chunk['start_time']) || !empty($chunk['end_time']));
        $inheritPrayerTimes = $rhythm->type === 'prayer' && $savedLocation && $untimed
            && ($chunkNames === $standardPrayerNames || $chunkNames === ['Fajr', 'Duha', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']);
        if (! $rhythm->local_times && ! $inheritPrayerTimes) return $data;
        $location = [...($savedLocation ?? $rhythm->local_times), 'include_duha' => (bool) ($rhythm->local_times['include_duha'] ?? in_array('Duha', $chunkNames, true))];
        $data['local_times'] = $location;
        try {
            $times = $this->calculate($rhythm->type, $location, $date);
            $byName = collect($times['chunks'])->keyBy('name');
            $data['chunks'] = array_map(function ($chunk) use ($byName) {
                $time = $byName->get($chunk['name']);
                return [...$chunk, 'start_time' => $time['start_time'] ?? null, 'end_time' => $time['end_time'] ?? null];
            }, $data['chunks']);
            $data['timing_timezone'] = $times['timezone'];
        } catch (ValidationException) {
            $data['chunks'] = array_map(fn ($chunk) => [...$chunk, 'start_time' => null, 'end_time' => null], $data['chunks']);
            $data['timing_error'] = 'Local times are unavailable. Your tasks are still available; retry by reloading the day.';
        }
        $data['timing_date'] = $date;
        return $data;
    }
}
