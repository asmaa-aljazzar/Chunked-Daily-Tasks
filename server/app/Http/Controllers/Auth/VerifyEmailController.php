<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class VerifyEmailController extends Controller
{
    public function __invoke(Request $request, string $id, string $hash): RedirectResponse
    {
        $frontend = rtrim(config('app.frontend_url'), '/');
        $user = User::find($id);

        if (! $user || ! hash_equals(sha1($user->getEmailForVerification()), $hash)) {
            return redirect()->away($frontend.'/verification-link-invalid');
        }

        if (! $user->hasVerifiedEmail()) {
            abort_unless($user->markEmailAsVerified(), 500);
            event(new Verified($user));
        }

        $pending = $request->session()->get('pending_registration');

        if (
            Auth::guest()
            && \App\Support\BetaAdmission::canSignIn($user)
            && ($pending['user_id'] ?? null) === $user->getKey()
            && ($pending['expires_at'] ?? 0) > now()->timestamp
        ) {
            $request->session()->forget('pending_registration');
            Auth::login($user);
            $request->session()->regenerate();

            return redirect()->away($frontend.'/day');
        }

        return redirect()->away($frontend.'/login?verified=1');
    }
}
