<?php

namespace App\Services;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

class MediaTokenSigner
{
    public function available(): bool { return class_exists(JWT::class); }

    public function sign(array $claims): string
    {
        abort_unless($this->available(), 503, 'Install the free media signing dependency first.');
        return JWT::encode($claims, config('focus_rooms.media.api_secret'), 'HS256');
    }

    public function webhook(string $token, string $body): array
    {
        abort_unless($this->available(), 503, 'Media signing is not installed.');
        try {
            $claims = (array) JWT::decode($token, new Key(config('focus_rooms.media.api_secret'), 'HS256'));
            abort_unless(($claims['iss'] ?? null) === config('focus_rooms.media.api_key'), 401);
            abort_unless(isset($claims['exp'], $claims['sha256']) && $claims['exp'] >= time(), 401);
            abort_unless(hash_equals($claims['sha256'], base64_encode(hash('sha256', $body, true))), 401);
            return $claims;
        } catch (\Throwable) {
            abort(401, 'Invalid media event signature.');
        }
    }
}
