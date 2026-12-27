<?php

namespace App\Console\Commands;

use App\Services\FixedStudyRooms;
use App\Services\RoomMediaReconciler;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

class WatchStudyMedia extends Command
{
    protected $signature = 'study:media-watch {--once : Reconcile once and exit}';
    protected $description = 'Enforce study room camera deadlines, membership and media permissions';
    public function handle(RoomMediaReconciler $reconciler, FixedStudyRooms $fixed): int
    {
        $fixed->ensure();
        do {
            try { $reconciler->tick(); }
            catch (\Throwable $error) {
                Cache::forget('study-media:watchdog');
                $reason = $error instanceof \Illuminate\Http\Client\RequestException ? 'Media API HTTP '.$error->response->status() : class_basename($error);
                $this->error('Media reconciliation failed ('.$reason.'). Check the local server, configuration, and signing dependency.');
                if ($this->option('once')) return self::FAILURE;
            }
            if (!$this->option('once')) usleep(2_000_000);
        } while (!$this->option('once'));
        return self::SUCCESS;
    }
}
