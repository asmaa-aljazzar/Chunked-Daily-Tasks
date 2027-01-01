<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use App\Support\FocusRoomInvite;
use App\Support\BetaAdmission;

class VerifyEmailController extends Controller
{
    public function __invoke(Request $request, string $id, string $hash): RedirectResponse
    {
        $frontend = rtrim(config('app.frontend_url'), '/');
        $user = User::find($id);

        if (! $user || ! hash_equals(sha1($user->getEmailForVerification()), $hash)) {
            return redirect()->away($frontend.'/verification-link-invalid');
        }

        $newlyVerified = ! $user->hasVerifiedEmail();
        if ($newlyVerified) {
            abort_unless($user->markEmailAsVerified(), 500);
            event(new Verified($user));
        }

        // Only the first successful verification of this account may resume its room invitation.
        // An unrelated signed-in account must not receive the token. No ordinary login/navigation
        // automatically reads pending invites; only an explicit signed verification continuation does.
        $room = null;
        if ($newlyVerified && (Auth::guest() || Auth::id() === $user->getKey()) && BetaAdmission::canSignIn($user)) {
            $candidate = FocusRoomInvite::token($user->pending_focus_invite);
            if ($candidate && User::whereKey($user->getKey())->where('pending_focus_invite', $candidate)->update(['pending_focus_invite' => null])) $room = $candidate;
        }
        $pending = $request->session()->get('pending_registration');

        if (
            Auth::guest()
            && BetaAdmission::canSignIn($user)
            && ($pending['user_id'] ?? null) === $user->getKey()
            && ($pending['expires_at'] ?? 0) > now()->timestamp
        ) {
            $request->session()->forget('pending_registration');
            Auth::login($user);
            $request->session()->regenerate();

            return redirect()->away($frontend.($room ? '/focus-room/'.$room : '/day'))->header('Referrer-Policy', 'no-referrer');
        }

        if ($room && Auth::id() === $user->getKey()) return redirect()->away($frontend.'/focus-room/'.$room)->header('Referrer-Policy', 'no-referrer');
        return redirect()->away($frontend.'/login?verified=1'.($room ? '#room='.$room : ''))->header('Referrer-Policy', 'no-referrer');
    }
}
