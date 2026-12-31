<?php

namespace Database\Seeders;

use App\Models\User;
use App\Services\DayRhythmHistory;
use App\Support\ActivityDays;
use App\Support\FocusHistory;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Ramsey\Uuid\Uuid;
use RuntimeException;

class PersonalWorkspaceDemoSeeder extends Seeder
{
    private const MARKER = '[Chunked demo]';

    public function run(): void
    {
        $email = getenv('CHUNKED_DEMO_EMAIL');
        $connection = config('database.default');
        $host = config("database.connections.$connection.host");
        if (!app()->environment('local') || !in_array($host, ['127.0.0.1', 'localhost'], true) || !$email) {
            throw new RuntimeException('Use only a local database and explicitly set CHUNKED_DEMO_EMAIL to an existing test account.');
        }

        $user = User::query()->where('email', $email)->where('role', 'user')->firstOrFail();
        $today = ActivityDays::today($user);
        $now = CarbonImmutable::now($today->timezone);
        $joinYear = getenv('CHUNKED_DEMO_JOIN_YEAR');
        if ($joinYear !== false && (!preg_match('/^\d{4}$/', $joinYear) || (int) $joinYear < $today->year - 10 || (int) $joinYear > $today->year)) {
            throw new RuntimeException('Choose a demo join year within the last ten years.');
        }
        $join = $joinYear === false ? null : $today->setDate((int) $joinYear, 1, 1);
        DB::transaction(function () use ($user, $today, $now, $join) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $chunks = DB::table('chunks')->where('day_structure_id', $user->active_day_structure_id)
                ->whereNull('deleted_at')->orderBy('sort_order')->get(['id', 'name'])->all();
            if ($join) {
                // Explicit historical demo mode. Leave the already-populated recent
                // workspace alone and backdate only this local account's membership.
                DB::table('users')->where('id', $user->id)->update(['created_at' => $this->utc($join->setTime(8, 0))]);
                $offset = -(int) $join->diffInDays($today);
                $this->seedHistoricalTasks($user, $join, $today, $chunks);
                $this->seedHabits($user, $today, $now, $chunks, $offset, -121, $join);
                $this->seedFocus($user, $today, $now, $chunks, $offset, -401);
                $this->seedReflections($user, $today, $now, $offset, -151);
                if ($user->activeDayStructure) app(DayRhythmHistory::class)->freezeReferencedDates($user, $user->activeDayStructure);
                return;
            }
            $this->seedRhythms($user, $today);
            $goals = $this->seedGoals($user, $today);
            $this->seedTasks($user, $today, $now, $chunks, $goals);
            $this->seedHabits($user, $today, $now, $chunks);
            $this->seedFocus($user, $today, $now, $chunks);
            $this->seedReflections($user, $today, $now);
            if ($user->activeDayStructure) {
                app(DayRhythmHistory::class)->freezeReferencedDates($user, $user->activeDayStructure);
            }
        });

        $this->command?->info('Added synthetic workspace records for the selected local account only; existing records were preserved.');
    }

    private function uuid(User $user, string $key): string
    {
        return Uuid::uuid5(Uuid::NAMESPACE_URL, "chunked-personal-demo/{$user->id}/$key")->toString();
    }

    private function noise(string $key): int
    {
        return (int) sprintf('%u', crc32($key));
    }

    private function utc(CarbonImmutable $time): string
    {
        return $time->utc()->toDateTimeString();
    }

    private function insertOnce(string $table, array $key, array $values): int
    {
        $existing = DB::table($table)->where($key)->value('id');
        return $existing ? (int) $existing : DB::table($table)->insertGetId([...$key, ...$values]);
    }

    private function seedRhythms(User $user, CarbonImmutable $today): void
    {
        $created = $this->utc($today->subWeeks(6));
        foreach ([
            ['Demo: Deep work day', 155, [
                ['Morning reset', '07:00', '09:00'],
                ['Deep work', '09:00', '12:00'],
                ['Afternoon projects', '13:00', '16:00'],
                ['Evening wind-down', '18:00', '21:30'],
            ]],
            ['Demo: Weekend reset', 35, [
                ['Slow morning', '08:00', '10:00'],
                ['Personal projects', '10:00', '13:00'],
                ['Outside and errands', '14:00', '17:00'],
                ['Plan next week', '19:00', '21:00'],
            ]],
        ] as [$name, $color, $slots]) {
            $rhythm = $this->insertOnce('day_structures', ['user_id' => $user->id, 'name' => $name, 'type' => 'custom'], [
                'color_degree' => $color, 'created_at' => $created, 'updated_at' => $created,
            ]);
            foreach ($slots as $i => [$label, $start, $end]) {
                $this->insertOnce('chunks', ['day_structure_id' => $rhythm, 'name' => $label], [
                    'start_time' => $start, 'end_time' => $end, 'sort_order' => $i,
                    'created_at' => $created, 'updated_at' => $created,
                ]);
            }
        }
    }

    private function seedGoals(User $user, CarbonImmutable $today): array
    {
        $result = [];
        $goals = [
            ['Build a portfolio project', 'Publish a small, polished application with a clear README.', null, false],
            ['Become confident with JavaScript', 'Practice real problems and review fundamentals.', null, false],
            ['Create a consistent study routine', 'Make study sessions more consistent without burning out.', null, false],
            ['Read more thoughtfully', 'Finish two books and keep short notes on useful ideas.', null, false],
            ['Finish the API fundamentals course', 'Complete exercises and build a simple REST API.', 32, false],
            ['Organize my study materials', 'Try a new organization system; revisit when useful.', null, true],
        ];
        foreach ($goals as $i => [$title, $description, $completedAgo, $archived]) {
            $created = $this->utc($today->subDays(160 + $i * 4));
            $result[] = $this->insertOnce('goals', [
                'user_id' => $user->id, 'description' => self::MARKER." Goal ".($i + 1).": $description",
            ], [
                'title' => $title, 'completed_at' => $completedAgo === null ? null : $this->utc($today->subDays($completedAgo)->setTime(16, 0)),
                'is_archive' => $archived, 'created_at' => $created, 'updated_at' => $created,
            ]);
        }
        return $result;
    }

    private function seedTasks(User $user, CarbonImmutable $today, CarbonImmutable $now, array $chunks, array $goals): void
    {
        $topics = [
            ['Sketch the home page layout', 'Build a reusable component', 'Polish responsive spacing', 'Check empty and loading states', 'Review project README', 'Test error handling', 'Clean up unused styles', 'Write a component test', 'Refactor the API client', 'Prepare a project demo'],
            ['Practice array methods', 'Solve two JavaScript exercises', 'Read about closures', 'Practice promises and async/await', 'Review object and string methods', 'Try a small coding challenge', 'Explain a solution out loud', 'Review data structures', 'Debug an exercise', 'Review Git workflow'],
            ['Plan the next study block', 'Review yesterday’s study notes', 'Summarize a tutorial', 'Practice one topic for 30 minutes', 'Work through a lesson', 'Organize my study notes', 'Review the week’s progress', 'Prepare for tomorrow', 'Try a distraction-free session', 'Review course exercises'],
            ['Read a chapter', 'Highlight useful ideas', 'Summarize the chapter in a paragraph', 'Read ten pages', 'Write a short book reflection', 'Revisit last week’s reading notes', 'Pick the next chapter', 'Capture one quote and why it matters', 'Review reading plan', 'Continue the book'],
            ['Review HTTP methods', 'Practice API authentication', 'Create a simple database query', 'Write an API test in Postman', 'Complete the REST API exercise', 'Validate request parameters', 'Document endpoint responses', 'Review status codes', 'Build a small API example', 'Finish API course notes'],
            ['Sort the course folders', 'Back up useful notes', 'Label project resources', 'Organize lesson links', 'Review study folders', 'Create a reference checklist', 'File completed exercises', 'Collect tutorial links', 'Review archived notes', 'Organize code snippets'],
        ];
        for ($offset = -125; $offset <= 14; $offset++) {
            $day = $today->addDays($offset);
            $date = $day->toDateString();
            $n = $this->noise("tasks:$date");
            if ($offset < -6 && $n % 8 === 0) continue;
            $count = $offset === 0 ? 7 : ($offset > 0 ? 1 + $n % 3 : 2 + $n % 4);
            for ($slot = 0; $slot < $count; $slot++) {
                $goalIndex = ($n + $slot) % ($offset < -35 ? 6 : 4);
                $title = $topics[$goalIndex][($n + $slot * 7) % count($topics[$goalIndex])];
                $description = self::MARKER." Task $date / $slot. Work through the next step and leave a short note if useful.";
                $chunk = $chunks && $slot % 5 !== 4 ? $chunks[$slot % count($chunks)] : null;
                $done = $offset < -6 || ($offset < 0 && (($n + $slot) % 5 !== 0)) || ($offset === 0 && $slot < 2);
                $finished = $done ? $this->utc($day->setTime(9 + $slot % 10, 15)->min($now)) : null;
                $created = $this->utc($day->subDay()->setTime(18, 0)->min($now));
                $id = $this->insertOnce('tasks', ['user_id' => $user->id, 'planned_date' => $date, 'description' => $description], [
                    'title' => $title, 'chunk_id' => $chunk?->id, 'chunk_name_snapshot' => $chunk?->name,
                    'goal_id' => $goals[$goalIndex], 'priority' => ['medium', 'low', 'high'][($n + $slot) % 3],
                    'completed_at' => $finished, 'pinned' => $offset >= 0 && $slot === 0,
                    'sort_order' => 100 + $slot, 'created_at' => $created, 'updated_at' => $finished ?? $created,
                ]);
                if ($slot % 3 === 0) {
                    foreach (['Prepare the materials', 'Complete the exercise and review it'] as $index => $step) {
                        $this->insertOnce('task_checklist_items', ['task_id' => $id, 'title' => $step], [
                            'sort_order' => $index, 'completed_at' => $finished,
                            'created_at' => $created, 'updated_at' => $finished ?? $created,
                        ]);
                    }
                }
            }
            if ($offset <= 0) DB::table('daily_visits')->insertOrIgnore(['user_id' => $user->id, 'visited_on' => $date]);
        }
    }

    private function seedHistoricalTasks(User $user, CarbonImmutable $join, CarbonImmutable $today, array $chunks): void
    {
        $last = $today->subDays(126);
        if ($join->gt($last)) return;
        $topics = [
            ['Practice programming exercises', 'Complete a small coding challenge', 'Review code and write a short summary', 'Build a small feature', 'Test the latest changes', 'Study algorithms and data structures'],
            ['Review my study notes', 'Finish a chapter', 'Organize course materials', 'Plan the next week', 'Practice a topic for half an hour', 'Summarize what I learned'],
        ];
        for ($year = $join->year; $year <= $last->year; $year++) {
            $start = $join->setDate($year, 1, 1);
            $end = $start->endOfYear()->startOfDay()->min($last);
            $goals = [];
            foreach (['Build my coding foundation', 'Develop a sustainable study routine'] as $i => $title) {
                $goals[] = $this->insertOnce('goals', ['user_id' => $user->id, 'description' => self::MARKER." Historical goal $year / $i"], [
                    'title' => "$title ($year)",
                    'completed_at' => $this->utc($end->setTime(20, 0)),
                    'is_archive' => false, 'created_at' => $this->utc($start->setTime(8, 0)),
                    'updated_at' => $this->utc($end->setTime(20, 0)),
                ]);
            }
            for ($day = $start; $day->lte($end); $day = $day->addDay()) {
                $date = $day->toDateString();
                $n = $this->noise("historical-tasks:$date");
                if ($n % 7 < 3) continue;
                for ($slot = 0; $slot < 1 + $n % 3; $slot++) {
                    $category = ($n + $slot) % 2;
                    $chunk = $chunks ? $chunks[$slot % count($chunks)] : null;
                    $created = $this->utc($day->setTime(8, 0));
                    $finished = $this->utc($day->setTime(11 + $slot * 2, 30));
                    $id = $this->insertOnce('tasks', ['user_id' => $user->id, 'planned_date' => $date, 'description' => self::MARKER." Historical task $date / $slot"], [
                        'title' => $topics[$category][($n + $slot) % count($topics[$category])],
                        'goal_id' => $goals[$category], 'chunk_id' => $chunk?->id, 'chunk_name_snapshot' => $chunk?->name,
                        'priority' => ['low', 'medium', 'high'][($n + $slot) % 3],
                        'completed_at' => $finished, 'pinned' => false, 'sort_order' => 100 + $slot,
                        'created_at' => $created, 'updated_at' => $finished,
                    ]);
                    if ($slot === 0 && $n % 3 === 0) {
                        $this->insertOnce('task_checklist_items', ['task_id' => $id, 'title' => 'Review and finish the next step'], [
                            'sort_order' => 0, 'completed_at' => $finished, 'created_at' => $created, 'updated_at' => $finished,
                        ]);
                    }
                }
                DB::table('daily_visits')->insertOrIgnore(['user_id' => $user->id, 'visited_on' => $date]);
            }
        }
    }

    private function seedHabits(User $user, CarbonImmutable $today, CarbonImmutable $now, array $chunks, int $startOffset = -120, int $endOffset = 0, ?CarbonImmutable $join = null): void
    {
        $created = $this->utc($today->subDays(150)->setTime(8, 0));
        $all = [0, 1, 2, 3, 4, 5, 6];
        $habits = [
            ['Read a little', 'read', '#93B5AA', 'pages', 10, $all, '08:00', 'Read more consistently'],
            ['Drink water', 'water', '#78A9CE', 'glasses', 8, $all, null, 'Stay hydrated'],
            ['Study without distractions', 'focus', '#C5A2DA', 'minutes', 45, [0, 1, 2, 3, 4, 5], '10:00', 'Build steady study time'],
            ['Go for a walk', 'fitness', '#9FBF81', 'minutes', 25, [0, 2, 4, 6], '17:00', 'Move and get some fresh air'],
            ['Write a reflection', 'write', '#D6A778', null, 1, [0, 2, 4, 6], '20:00', 'Notice what helped today'],
            ['Stretch for a few minutes', 'mindful', '#E3A7A1', 'minutes', 10, $all, '21:00', 'Wind down before bed'],
        ];
        foreach ($habits as $i => [$title, $symbol, $color, $unit, $target, $weekdays, $planned, $goal]) {
            $habit = $this->insertOnce('habits', ['user_id' => $user->id, 'description' => self::MARKER.' Habit '.($i + 1)], [
                'title' => $title, 'symbol' => $symbol, 'color' => $color, 'unit' => $unit,
                'daily_target' => $target, 'weekdays' => json_encode($weekdays), 'planned_time' => $planned,
                'goal' => $goal, 'monthly_goal' => count($weekdays) >= 6 ? 22 : 12,
                'weekly_goal' => min(count($weekdays), 5), 'add_to_day' => $i < 4,
                'chunk_id' => $chunks ? $chunks[$i % count($chunks)]->id : null,
                'sort_order' => 100 + $i, 'created_at' => $created, 'updated_at' => $created,
            ]);
            if ($join) {
                $stamp = $this->utc($join->setTime(8, 0));
                DB::table('habits')->where('id', $habit)->where('user_id', $user->id)->where('created_at', '>', $stamp)->update(['created_at' => $stamp]);
            }
            for ($offset = $startOffset; $offset <= $endOffset; $offset++) {
                $day = $today->addDays($offset);
                $date = $day->toDateString();
                if (!in_array($day->dayOfWeek, $weekdays, true)) continue;
                $n = $this->noise("habit:$i:$date") % 10;
                if ($n < 2 || ($offset === 0 && $i % 2 === 1)) continue;
                $amount = $n < 4 && $target > 1 ? max(1, (int) floor($target * 0.6)) : $target;
                $stamp = $this->utc($day->setTime(8 + $i * 2, 20)->min($now));
                DB::table('habit_completions')->insertOrIgnore([
                    'habit_id' => $habit, 'completed_on' => $date, 'completed_count' => $amount,
                    'target_count' => $target, 'unit' => $unit, 'completed_on_time' => $amount >= $target,
                    'created_at' => $stamp, 'updated_at' => $stamp,
                ]);
            }
        }
    }

    private function seedFocus(User $user, CarbonImmutable $today, CarbonImmutable $now, array $chunks, int $startOffset = -400, int $endOffset = 0): void
    {
        for ($offset = $startOffset; $offset <= $endOffset; $offset++) {
            $day = $today->addDays($offset);
            $date = $day->toDateString();
            $n = $this->noise("focus:$date");
            if ($n % 6 < 2 && $offset < -6) continue;
            if ($offset === -4 || $offset === -1) continue;
            $count = $offset >= -6 ? 2 + $n % 4 : 1 + $n % (2 + $day->month % 4);
            for ($slot = 0; $slot < $count; $slot++) {
                $minutes = [20, 25, 30, 40, 45, 50, 55, 60][($n + $slot * 3) % 8];
                $ended = $day->setTime(9 + $slot * 2, 15 + $n % 30);
                if ($ended->gt($now)) continue;
                $key = $this->uuid($user, "focus:$date:$slot");
                if (DB::table('focus_sessions')->where('session_key', $key)->exists()) continue;
                FocusHistory::record($user, $key, $minutes * 60, $ended->timestamp);
                $chunk = $chunks ? $chunks[$slot % count($chunks)] : null;
                $stored = DB::table('focus_sessions')->where('session_key', $key)->first(['id', 'focus_plan_id']);
                if (!$stored) continue;
                $started = $this->utc($ended->subMinutes($minutes));
                $finished = $this->utc($ended);
                DB::table('focus_sessions')->where('id', $stored->id)->where('user_id', $user->id)->update([
                    'context_note' => self::MARKER.' Recorded study session', 'chunk_id' => $chunk?->id,
                    'chunk_name_snapshot' => $chunk?->name, 'created_at' => $started, 'updated_at' => $finished, 'started_at' => $started, 'counted_at' => $finished,
                ]);
                DB::table('focus_plans')->where('id', $stored->focus_plan_id)->where('user_id', $user->id)->update([
                    'current_chunk_id' => $chunk?->id, 'current_chunk_name_snapshot' => $chunk?->name, 'created_at' => $started, 'updated_at' => $finished,
                ]);
            }
            DB::table('daily_visits')->insertOrIgnore(['user_id' => $user->id, 'visited_on' => $date]);
        }
    }

    private function seedReflections(User $user, CarbonImmutable $today, CarbonImmutable $now, int $startOffset = -150, int $endOffset = 0): void
    {
        $entries = [
            ['A good start', 'Starting with one small task made it easier to focus. Tomorrow I want to keep my phone away while I study.'],
            ['A quieter afternoon', 'I finished my first priorities, then took a short walk. The break helped me start the next session with more energy.'],
            ['A lesson about planning', 'I planned too many things at once. Next time I will leave room for unexpected tasks and choose one important thing first.'],
            ['Small progress', 'The coding exercise was challenging, but working through examples helped. I am getting better at noticing the pattern.'],
            ['Finding my rhythm', 'A shorter session worked well today. I noticed that clear breaks make it easier to return without feeling rushed.'],
            ['A balanced day', 'Reading a few pages and moving outside helped me feel more grounded. Tomorrow I will protect that time again.'],
            ['Review and reset', 'I completed several steps toward my project. I want to review the tricky parts instead of only chasing the next task.'],
            ['An energy check', 'My energy dropped later in the day. I can make tomorrow easier by preparing my materials tonight and starting gently.'],
            ['A useful habit', 'Checking in on my habits reminded me that consistency matters more than perfection. I can restart after a missed day.'],
            ['Looking ahead', 'The week felt more manageable when I wrote down my priorities first. I want to carry that approach into the next week.'],
        ];
        for ($offset = $startOffset; $offset <= $endOffset; $offset++) {
            $day = $today->addDays($offset);
            $date = $day->toDateString();
            $n = $this->noise("reflection:$date");
            if ($n % 4 !== 0 && $offset !== 0) continue;
            [$title, $note] = $entries[$n % count($entries)];
            $stamp = $this->utc($day->setTime(20, 30)->min($now));
            $draftKey = $this->uuid($user, "reflection:$date");
            $content = [
                ['type' => 'text', 'text' => $note, 'bold' => false],
                ['type' => 'text', 'text' => 'Synthetic demo entry for testing the workspace.', 'bold' => false],
            ];
            $this->insertOnce('reflection_pages', ['user_id' => $user->id, 'draft_key' => $draftKey], [
                'written_on' => $date, 'title' => $title, 'font' => 'handwriting', 'font_size' => 20,
                'ink' => 'theme', 'content' => json_encode($content), 'preview' => $note,
                'ai_allowed' => false, 'created_at' => $stamp, 'updated_at' => $stamp,
            ]);
            $this->insertOnce('reflections', ['user_id' => $user->id, 'from_date' => $date, 'to_date' => $date, 'note' => self::MARKER.' '.$note], [
                'energy' => ['low', 'steady', 'high'][$n % 3], 'created_at' => $stamp, 'updated_at' => $stamp,
            ]);
        }
    }
}
