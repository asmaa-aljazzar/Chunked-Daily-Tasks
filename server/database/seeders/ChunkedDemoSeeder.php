<?php

namespace Database\Seeders;

use App\Models\Plan;
use App\Models\Theme;
use Carbon\CarbonImmutable;
use Faker\Factory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class ChunkedDemoSeeder extends Seeder
{
    private const USER_COUNT = 150;

    private const DAILY_SIGNUPS = [3, 7, 5, 10, 4, 8, 6];

    private const TEST_ACCOUNT_PASSWORD = 'ChunkedDemo!2026';

    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('ChunkedDemoSeeder is limited to local and testing environments.');
        }

        DB::transaction(function (): void {
            $now = CarbonImmutable::now();
            $emails = $this->seedUsers($now);

            $this->seedActivity($emails, $now);
            $this->seedPlans();
            $this->seedThemes();
        });
    }

    private function seedUsers(CarbonImmutable $now): array
    {
        $faker = Factory::create('en_US');
        $faker->seed(27041);
        $password = Hash::make(self::TEST_ACCOUNT_PASSWORD);
        $signupDates = [];
        $today = $now->startOfDay();

        // Keep most sign-ups outside the dashboard's recent window.
        $olderUsers = self::USER_COUNT - array_sum(self::DAILY_SIGNUPS);

        for ($index = 0; $index < $olderUsers; $index++) {
            $daysAgo = 8 + (($index * 17) % 83);
            $minuteOfDay = 420 + (($index * 137) % 900);
            $signupDates[] = $today->subDays($daysAgo)->addMinutes($minuteOfDay);
        }

        // Today goes last, and its sign-ups are always at or before the current time.
        foreach (array_reverse(self::DAILY_SIGNUPS, true) as $daysAgo => $count) {
            $day = $today->subDays($daysAgo);
            $minutesAvailable = $daysAgo === 0 ? (int) $day->diffInMinutes($now) : 1260;

            for ($number = 1; $number <= $count; $number++) {
                $signupDates[] = $day->addMinutes(intdiv($number * $minutesAvailable, $count + 1));
            }
        }

        $users = [];

        foreach ($signupDates as $index => $createdAt) {
            $isAdmin = $index < 3;
            $email = $isAdmin
                ? sprintf('admin%d@chunked-demo.test', $index + 1)
                : sprintf('user%03d@chunked-demo.test', $index - 2);

            $users[] = [
                'name' => $isAdmin ? 'Demo Admin ' . ($index + 1) : $faker->name(),
                'email' => $email,
                'email_verified_at' => $createdAt,
                'password' => $password,
                'role' => $isAdmin ? 'admin' : 'user',
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ];
        }

        DB::table('users')->upsert(
            $users,
            ['email'],
            ['created_at', 'updated_at', 'email_verified_at'],
        );

        return array_column($users, 'email');
    }

    private function seedActivity(array $emails, CarbonImmutable $now): void
    {
        $userIds = DB::table('users')->whereIn('email', $emails)->pluck('id', 'email');

        $sessions = [];
        $olderUsers = self::USER_COUNT - array_sum(self::DAILY_SIGNUPS);
        $activeWindow = max(1, min(45, intdiv((int) config('session.lifetime', 120), 2))) * 60;

        for ($index = 0; $index < 70; $index++) {
            // Pick distinct accounts from the older cohort. Some have recent activity,
            // some have older activity, and the other accounts have no demo session.
            $email = $emails[($index * 13) % $olderUsers];
            $lastActivity = $index < 27
                ? $now->subSeconds(1 + intdiv($index * $activeWindow, 27))
                : $now->subHours(26 + (($index - 27) * 3));

            $sessions[] = [
                'id' => sha1('chunked-demo-activity:' . $email),
                'user_id' => $userIds[$email],
                'ip_address' => null,
                'user_agent' => 'Chunked demo activity',
                'payload' => base64_encode(serialize([])),
                'last_activity' => $lastActivity->timestamp,
            ];
        }

        DB::table('sessions')->upsert($sessions, ['id'], ['user_id', 'last_activity']);
    }

    private function seedPlans(): void
    {
        $plans = [
            ['Chunked Free', '0.00', 'none', true],
            ['Focus Plus Monthly', '3.49', 'month', true],
            ['Focus Plus Yearly', '34.99', 'year', true],
            ['Study Pro Monthly', '6.99', 'month', true],
            ['Study Pro Yearly', '69.99', 'year', true],
            ['Founding Member Annual', '24.99', 'year', false],
        ];

        foreach ($plans as [$name, $price, $interval, $isActive]) {
            Plan::firstOrCreate(['name' => $name], [
                'price' => $price,
                'currency' => 'USD',
                'billing_interval' => $interval,
                'is_active' => $isActive,
            ]);
        }
    }

    private function seedThemes(): void
    {
        $colorKeys = ['primary', 'background', 'surface', 'text', 'accent'];

        $themes = [
            ['Olive Study',        'light', ['#345642', '#F4F0E5', '#FFFCF5', '#24362B', '#C9A86A']],
            ['Apricot Desk',       'light', ['#994F38', '#F9EDE3', '#FFF8F3', '#432B26', '#D18A5D']],
            ['Paper & Ink',        'light', ['#343C59', '#EEEDF3', '#FAF9FE', '#222635', '#8170AE']],
            ['Lemon Linen',        'light', ['#665918', '#F8F3D9', '#FFFCED', '#39341D', '#CBAC4F']],
            ['Damask Rose',        'light', ['#87435C', '#F8ECF1', '#FFF8FB', '#452635', '#C2879C']],
            ['Sea Glass',          'light', ['#2B625D', '#E5F0ED', '#F5FCFA', '#233E3A', '#79A59A']],
            ['Quiet Lavender',     'light', ['#645177', '#F2EDF6', '#FDF9FF', '#332744', '#A48DBC']],
            ['Sandstone Library', 'light', ['#775449', '#F4EBDF', '#FFF9F0', '#402E2A', '#BE966F']],
            ['Blue Hour Notes',    'light', ['#325F83', '#E7F0F9', '#F7FBFF', '#263A4D', '#77A1C5']],
            ['Pearl Morning',      'light', ['#526355', '#EEF1E9', '#FCFDF8', '#27342C', '#B5A17E']],
            ['Cedar Midnight',    'dark',  ['#8EB39C', '#14241E', '#20362C', '#E8F1E8', '#D4B77D']],
            ['Deep Harbor',       'dark',  ['#8BB8CF', '#101F2D', '#1C3142', '#E5F1F7', '#D9AB78']],
            ['Mulberry Lamp',     'dark',  ['#D39AB3', '#271924', '#392637', '#F9EAF3', '#EDBD95']],
            ['Amber Hearth',      'dark',  ['#E3AE72', '#221A14', '#37291F', '#F8EFE3', '#E3C88C']],
            ['Violet Observatory','dark',  ['#AE9BD9', '#1D1A2D', '#2B2540', '#F1EBFD', '#8BBAC5']],
            ['Storm Reading',     'dark',  ['#9DB2C3', '#1A212A', '#272F39', '#EDF1F5', '#C7A876']],
            ['Rosewood Night',    'dark',  ['#DB9A91', '#271B1B', '#3A292B', '#FAEEEA', '#DCC08C']],
            ['Moss After Rain',   'dark',  ['#A2B681', '#1A2317', '#293724', '#EDF3E2', '#C7AA71']],
            ['Indigo Moon',       'dark',  ['#9EA9EC', '#181C33', '#272D49', '#EFF1FF', '#CDA2CC']],
            ['Teal Lantern',      'dark',  ['#89C4BA', '#142726', '#203B39', '#E7F7F3', '#CFAD76']],
        ];

        foreach ($themes as $index => [$name, $mode, $palette]) {
            Theme::firstOrCreate(['name' => $name], [
                'mode' => $mode,
                'colors' => array_combine($colorKeys, $palette),
                'is_active' => ! in_array($index, [6, 14, 18], true),
            ]);
        }
    }
}

