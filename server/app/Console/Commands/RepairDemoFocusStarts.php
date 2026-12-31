<?php

namespace App\Console\Commands;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class RepairDemoFocusStarts extends Command
{
    protected $signature = 'focus:repair-demo-starts {email} {--apply : Back up and repair verified demo rows}';

    protected $description = 'Dry-run or repair corrupted historical starts for one explicitly selected local demo account';

    public function handle(): int
    {
        $host = config('database.connections.'.config('database.default').'.host');
        if (!app()->environment('local', 'testing') || (!app()->environment('testing') && !in_array($host, ['127.0.0.1', 'localhost'], true))) {
            $this->error('Only a local database is allowed.');
            return self::FAILURE;
        }

        $user = User::where('email', $this->argument('email'))->where('role', 'user')->first();
        if (!$user) {
            $this->error('No matching local demo user.');
            return self::FAILURE;
        }

        return DB::transaction(function () use ($user) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $rows = DB::table('focus_sessions as s')->join('focus_plans as p', 'p.id', '=', 's.focus_plan_id')
                ->where('s.user_id', $user->id)->where('p.user_id', $user->id)
                ->where('s.status', 'completed')->where('s.context_note', '[Chunked demo] Recorded study session')
                ->select('s.id', 's.started_at', 's.created_at', 's.updated_at', 's.ended_at', 's.counted_at', 's.focused_seconds', 'p.phase_started_at', 'p.phase_ends_at')
                ->lockForUpdate()->get();
            $candidates = $rows->filter(function ($row) {
                if (!$row->created_at || !$row->ended_at || !$row->started_at || $row->started_at === $row->created_at) return false;
                return $row->phase_started_at === $row->created_at
                    && $row->phase_ends_at === $row->ended_at
                    && $row->updated_at === $row->ended_at
                    && $row->counted_at === $row->ended_at
                    && $row->focused_seconds > 0 && $row->focused_seconds <= 7200
                    && CarbonImmutable::parse($row->created_at, 'UTC')->diffInSeconds(CarbonImmutable::parse($row->ended_at, 'UTC')) === (float) $row->focused_seconds;
            })->values();
            $this->info("Verified repair candidates: ".$candidates->count()." of ".$rows->count()." marked demo sessions.");
            if (!$this->option('apply') || $candidates->isEmpty()) return self::SUCCESS;

            $backup = 'focus-repair/demo-'.$user->id.'-'.now()->format('Ymd-His').'-'.bin2hex(random_bytes(4)).'.json';
            if (!Storage::disk('local')->put($backup, json_encode(['user_id' => $user->id, 'sessions' => $candidates->map(fn ($row) => ['id' => $row->id, 'started_at' => $row->started_at, 'restored_start' => $row->created_at])->all()], JSON_THROW_ON_ERROR | JSON_PRETTY_PRINT))) {
                $this->error('Could not write the backup. No rows changed.');
                return self::FAILURE;
            }
            foreach ($candidates as $row) {
                DB::table('focus_sessions')->where('user_id', $user->id)->where('id', $row->id)->where('started_at', $row->started_at)->update(['started_at' => $row->created_at]);
            }
            $this->info('Repaired '.$candidates->count().' verified starts. Original starts backed up to local storage: '.$backup);
            return self::SUCCESS;
        });
    }
}
