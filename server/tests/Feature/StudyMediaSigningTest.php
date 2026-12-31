<?php

namespace Tests\Feature;

use App\Services\MediaTokenSigner;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Tests\TestCase;

class StudyMediaSigningTest extends TestCase
{
    public function test_installed_jwt_library_signs_media_claims_and_verifies_livekit_body_signatures(): void
    {
        if (!class_exists(JWT::class)) $this->markTestSkipped('Install the optional firebase/php-jwt dependency to run the real signing interoperability check.');
        config(['focus_rooms.media.api_key' => 'test-key', 'focus_rooms.media.api_secret' => str_repeat('a', 64)]);
        $signer = app(MediaTokenSigner::class);
        $body = '{"event":"participant_joined"}';
        $claims = ['iss' => 'test-key', 'exp' => time() + 60, 'sha256' => base64_encode(hash('sha256', $body, true))];
        $token = $signer->sign($claims);
        $this->assertSame('test-key', JWT::decode($token, new Key(str_repeat('a', 64), 'HS256'))->iss);
        $this->assertSame($claims['sha256'], $signer->webhook($token, $body)['sha256']);
        $this->expectException(\Symfony\Component\HttpKernel\Exception\HttpException::class);
        $signer->webhook($token, '{"event":"track_published"}');
    }
}
