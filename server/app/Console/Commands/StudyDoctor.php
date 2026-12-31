<?php

namespace App\Console\Commands;

use App\Models\FocusRoom;
use App\Services\LiveKitTransport;
use App\Services\MediaTokenSigner;
use Illuminate\Console\Command;

class StudyDoctor extends Command
{
    protected $signature = 'study:doctor';
    protected $description = 'Check local camera-room prerequisites without printing credentials';
    public function handle(LiveKitTransport $media, MediaTokenSigner $signer): int
    {
        $checks = [
            'Five fixed public rooms seeded' => FocusRoom::where('is_fixed', true)->where('visibility', 'public')->count() === 5,
            'JWT signing dependency' => $signer->available(),
            'Media configuration' => $media->configured(),
            'Frontend media bundle' => is_file(base_path('../client/public/vendor/study-media/index.js')),
            'Policy worker heartbeat' => $media->ready(),
            'Image processing' => function_exists('imagecreatefromstring'),
        ];
        if ($media->configured()) {
            try { $media->rpc('ListRooms', '', []); $checks['Media server reachable'] = true; }
            catch (\Illuminate\Http\Client\RequestException $error) {
                $checks['Media server reachable'] = false;
                $this->warn('Media API rejected the health request (HTTP '.$error->response->status().'). Check configuration and restart the policy worker after code changes.');
            }
            catch (\Throwable) { $checks['Media server reachable'] = false; $this->warn('Media connection/signing failed. Check the local server and configuration.'); }
        }
        foreach ($checks as $label => $ok) $this->line(($ok ? 'OK    ' : 'MISSING    ').$label);
        return in_array(false, $checks, true) ? self::FAILURE : self::SUCCESS;
    }
}
