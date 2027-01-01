<?php

namespace App\Http\Controllers\Rhythm;

use Illuminate\Http\Request;
use App\Http\Controllers\Controller;
use App\Support\PremiumRhythms;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\DB;
use App\Support\ChunkTimes;

class DayStructureController extends Controller
{
    public function active(Request $request)
    {
        $user = $request->user();
        $rhythm = $user->dayStructures()
            ->with(['chunks' => fn ($query) => $query->orderBy('sort_order')->orderBy('id')])
            ->find($user->active_day_structure_id);

        return response()->json(['active_day_structure' => app(\App\Services\LocalRhythmTimes::class)->resolve($rhythm, \App\Support\ActivityDays::today($user)->toDateString(), $user->settings?->local_time_location)]);
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $data = $request->validate(['date' => 'sometimes|required|date_format:Y-m-d']);
        $user = $request->user();
        $structures = $user->dayStructures()
            ->with(['chunks' => fn ($query) => $query->orderBy('sort_order')->orderBy('id')])
            ->get();
        $date = $data['date'] ?? \App\Support\ActivityDays::today($user)->toDateString();
        $resolved = $structures->map(fn ($rhythm) => app(\App\Services\LocalRhythmTimes::class)->resolve($rhythm, $date, $user->settings?->local_time_location));
        $active = $resolved->firstWhere('id', $user->active_day_structure_id);

        return response()->json([
            'day_structures' => $resolved,
            'active_day_structure' => $active,
            'current_day_structure' => app(\App\Services\LocalRhythmTimes::class)->resolve($structures->firstWhere('id', $user->active_day_structure_id), \App\Support\ActivityDays::today($user)->toDateString(), $user->settings?->local_time_location),
            'day_rhythm' => app(\App\Services\DayRhythmHistory::class)->forDate($user, $date, $structures->firstWhere('id', $user->active_day_structure_id)),
            'active_day_structure_id' => $user->active_day_structure_id,
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        PremiumRhythms::authorize($request->user());
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'chunks' => ['required', 'array', 'list', 'min:1', 'max:30'],
            // [*] means every item
            'chunks.*.name' => ['required', 'string', 'max:255'],
            'chunks.*.start_time' => ['nullable', 'date_format:H:i'],
            'chunks.*.end_time' => ['nullable', 'date_format:H:i'],
        ]);
        ChunkTimes::validate($data['chunks']);

        $user = $request->user();

        // Creating a custom rhythm takes several database writes.
        // save the rhythm, save each chunk, then update the user’s active rhythm.
        //  Those writes should succeed together.
        $rhythm = DB::transaction(function () use ($user, $data) {
            $rhythm = $user->dayStructures()->create([
                'name' => $data['name'],
                'type' => 'custom',
            ]);

            foreach ($data['chunks'] as $index => $chunkData) {
                $rhythm->chunks()->create([
                    'name' => $chunkData['name'],
                    'start_time' => $chunkData['start_time'] ?? null,
                    'end_time' => $chunkData['end_time'] ?? null,
                    'sort_order' => $index + 1,
                ]);
            }

            $user->active_day_structure_id = $rhythm->id;
            $user->save();

            return $rhythm->load([ // fetch records of chunks related to this rhythm
                'chunks' => fn($query) => $query->orderBy('sort_order'),
            ]);
        });

        return response()->json($rhythm, 201);
    }

    /**
     * Activate a day structure to use
     */
    public function activate(Request $request, string $day_structure)
    {
        $user = $request->user();
        $rhythm = $user->dayStructures()->findOrFail($day_structure);

        $user->active_day_structure_id = $rhythm->id;
        $user->save();

        return response()->json([
            'active_day_structure_id' => $rhythm->id,
        ]);
    }


    /**
     * Display the specified resource.
     */
    // GET /api/day-structures/2
    public function show(Request $request, string $day_structure)
    {
        $rhythm = $request->user()
            ->dayStructures() // signed-in user’s saved rhythms
            ->with(['chunks' => fn($query) => $query->orderBy('sort_order')]) // include the related chunks.
            ->findOrFail($day_structure); // search for the one with this id

        return response()->json($rhythm); // send back the rhythm and it's chunks
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $day_structure)
    {
        $rhythm = $request->user()
            ->dayStructures()
            ->findOrFail($day_structure);

        if ($rhythm->type === 'custom') PremiumRhythms::authorize($request->user());

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'color_degree' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:3'],
        ]);

        app(\App\Services\DayRhythmHistory::class)->freezeReferencedDates($request->user(), $rhythm);
        $rhythm->update($data);

        return response()->json($rhythm->load('chunks'));
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, string $day_structure)
    {
        $rhythm = $request->user()
            ->dayStructures()
            ->findOrFail($day_structure);

        app(\App\Services\DayRhythmHistory::class)->freezeReferencedDates($request->user(), $rhythm);
        $rhythm->delete();

        return response()->noContent();
    }

    public function updateTimeRanges(Request $request, string $day_structure)
    {
        $user = $request->user();
        $rhythm = $user->dayStructures()->findOrFail($day_structure);
        abort_unless((int) $user->active_day_structure_id === (int) $rhythm->id, 409, 'Choose your current rhythm before setting time ranges.');
        if ($rhythm->type === 'custom') PremiumRhythms::authorize($user);
        abort_if($rhythm->local_times || ($rhythm->type === 'prayer' && $user->settings?->local_time_location && !$rhythm->chunks()->whereNotNull('start_time')->exists()), 422, 'Automatic local times are managed in location settings.');
        $data = $request->validate([
            'chunks' => ['required', 'array', 'list', 'min:1', 'max:30'],
            'chunks.*' => ['required', 'array:id,start_time,end_time'],
            'chunks.*.id' => ['required', 'integer', 'distinct'],
            'chunks.*.start_time' => ['present', 'nullable', 'date_format:H:i'],
            'chunks.*.end_time' => ['present', 'nullable', 'date_format:H:i'],
        ]);
        $saved = DB::transaction(function () use ($rhythm, $user, $data) {
            $locked = $user->dayStructures()->whereKey($rhythm->id)->lockForUpdate()->firstOrFail();
            $chunks = $locked->chunks()->lockForUpdate()->get()->keyBy('id');
            $input = collect($data['chunks'])->keyBy('id');
            abort_unless($chunks->count() === $input->count() && $chunks->keys()->diff($input->keys())->isEmpty(), 422, 'Include every current chunk exactly once.');
            $proposed = $chunks->map(fn ($chunk) => ['name' => $chunk->name, ...$input[$chunk->id]])->values()->all();
            ChunkTimes::validate($proposed);
            app(\App\Services\DayRhythmHistory::class)->freezeReferencedDates($user, $locked);
            foreach ($chunks as $chunk) $chunk->update(collect($input[$chunk->id])->only(['start_time', 'end_time'])->all());
            return $locked->load(['chunks' => fn ($query) => $query->orderBy('sort_order')]);
        });
        return response()->json($saved);
    }

    public function templates()
    {
        return response()->json(config('chunked.day_templates', []));
    }

    public function storeFromTemplate(Request $request)
    {
        $templates = config('chunked.day_templates', []);

        $data = $request->validate([
            'template_key' => ['required', 'string', Rule::in(array_keys($templates))],
        ]);

        // {'template_key': 'school'}
        $template = $templates[$data['template_key']];
        ChunkTimes::validate(array_values($template['chunks']));

        // use (...) lets the function access variables created outside it.
        $user = $request->user();

        // Pass those variables into the transaction.
        // Create a copy owned by the user.
        $structure = DB::transaction(function () use ($user, $template, $data) {
            $structure = $user->dayStructures()->create([
                'type' => $data['template_key'],
                'name' => $template['name'],
            ]);

            foreach (array_values($template['chunks']) as $index => $chunkData) {
                $structure->chunks()->create([
                    'name' => $chunkData['name'],
                    'start_time' => $chunkData['start_time'] ?? null,
                    'end_time' => $chunkData['end_time'] ?? null,
                    'sort_order' => $index + 1,
                ]);
            }

            // Make the new rhythm active.
            $user->active_day_structure_id = $structure->id;
            $user->save();

            // “Get the chunks that belong to this saved rhythm,
            // then return the rhythm with its chunks included.”
            return $structure->load('chunks');
        });

        // Return the saved rhythm to React.
        return response()->json($structure, 201);
    }
}
