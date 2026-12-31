<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'stripe' => [
        'secret' => env('STRIPE_SECRET_KEY'),
        'webhook_secret' => env('STRIPE_WEBHOOK_SECRET'),
        'live_enabled' => env('STRIPE_LIVE_ENABLED', false),
        // Use a presentment currency supported by the configured Stripe account.
        'sprout_currency' => env('STRIPE_SPROUT_CURRENCY', 'USD'),
    ],

    // PayPal is deliberately sandbox-only. Live endpoints are not enabled.
    'paypal_sandbox' => [
        'enabled' => env('PAYPAL_SANDBOX_ENABLED', false),
        'client_id' => env('PAYPAL_SANDBOX_CLIENT_ID'),
        'secret' => env('PAYPAL_SANDBOX_SECRET'),
        'webhook_id' => env('PAYPAL_SANDBOX_WEBHOOK_ID'),
        'local_callback_only' => env('PAYPAL_SANDBOX_LOCAL_CALLBACK_ONLY', false),
        'plan_ids' => env('PAYPAL_SANDBOX_PLAN_IDS', '{}'),
    ],

    'youtube' => [
        'key' => env('YOUTUBE_API_KEY'),
    ],

    'gemini' => [
        'key' => env('GEMINI_API_KEY'),
        'model' => env('GEMINI_MODEL', 'gemini-3.1-flash-lite'),
        'fallback_model' => env('GEMINI_FALLBACK_MODEL', 'gemini-flash-lite-latest'),
        'daily_limit' => env('GEMINI_DAILY_LIMIT', 5),
        'premium_daily_limit' => env('GEMINI_PREMIUM_DAILY_LIMIT', 50),
    ],

];
