<?php

namespace App\Console\Commands;

use App\Models\FocusRoom;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

class StudyRoomFixtures extends Command
{
    protected $signature = 'study:fixtures {owner : Email, email username, or exact display name of your local test account}';
    protected $description = 'Create temporary local rooms with one available seat and no available seats';

    public function handle(): int
    {
        if (!app()->environment('local', 'testing')) { $this->error('Test rooms can only be created locally.'); return self::FAILURE; }
        $name = $this->argument('owner');
        $matches = User::where('email', $name)->orWhere('email', 'like', $name.'@%')->orWhere('name', $name)->limit(2)->get();
        if ($matches->count() !== 1) { $this->error('Choose one unambiguous local account email.'); return self::FAILURE; }
        $owner = $matches->first();
        $guests = collect(range(1, 5))->map(fn ($index) => User::firstOrCreate(['email' => "study-fixture-$index@chunked.invalid"], ['name' => "Test participant $index", 'password' => Str::random(64), 'role' => 'user']));
        foreach (['One seat left' => 4, 'Full room' => 5] as $name => $count) {
            $members = [$owner->id, ...$guests->take($count)->pluck('id')->all()];
            $room = FocusRoom::create([
                'host_id' => $owner->id, 'creator_id' => $owner->id, 'invite' => Str::random(40),
                'name' => "[Local test] $name", 'member_limit' => 6, 'members' => $members,
                'visibility' => 'public', 'camera_policy' => 'disabled', 'is_fixed' => false,
                'last_activity_at' => now(), 'expires_at' => now()->addMinutes(15),
                'settings' => ['focus' => 25, 'short' => 5, 'long' => 15, 'interval' => 4, 'goal' => 4, 'autoStart' => false],
                'phase' => 'focus', 'remaining' => 1500, 'completed' => 0, 'voice_open' => false,
                'chat_open' => true, 'messages' => [], 'voice_members' => [], 'task_lists' => [],
            ]);
            // Keep synthetic occupancy for 15 minutes without browser heartbeats.
            $room->activeMemberships()->update(['last_seen_at' => now()->addMinutes(15)]);
            $this->line("$room->name: {$room->join_code} (".count($members).'/6)');
        }
        $this->info('Temporary fixtures expire in 15 minutes. Full rooms are excluded from public discovery.');
        return self::SUCCESS;
    }
}
