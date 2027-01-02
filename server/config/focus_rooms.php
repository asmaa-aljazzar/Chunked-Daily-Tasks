<?php

return [
    // Raise only after the media transport and representative load tests support it.
    'rollout_member_limit' => (int) env('FOCUS_ROOM_MEMBER_LIMIT', 6),
    'public_activity_minutes' => 5,
    'lifetime_hours' => 12,
    'reconnect_seconds' => 90,
    'camera_grace_seconds' => 60,
    'fixed_rooms' => [
        'quiet-corner' => 'Quiet Corner', 'deep-focus' => 'Deep Focus', 'reading-room' => 'Reading Room',
        'study-lounge' => 'Study Lounge', 'pomodoro-club' => 'Pomodoro Club',
    ],
    'fixed_camera_policies' => [
        'study-lounge' => 'optional', 'pomodoro-club' => 'optional',
    ],
    'media' => [
        'enabled' => env('FOCUS_MEDIA_ENABLED', false),
        'paused' => env('FOCUS_MEDIA_PAUSED', false),
        'server_url' => env('LIVEKIT_SERVER_URL', 'http://127.0.0.1:7880'),
        'public_url' => env('LIVEKIT_PUBLIC_URL', 'ws://127.0.0.1:7880'),
        'api_key' => env('LIVEKIT_API_KEY'),
        'api_secret' => env('LIVEKIT_API_SECRET'),
        'token_seconds' => 60,
    ],
];
