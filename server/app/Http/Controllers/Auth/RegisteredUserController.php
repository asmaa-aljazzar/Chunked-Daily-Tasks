<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use App\Support\BetaAdmission;
use App\Support\FocusRoomInvite;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;

class RegisteredUserController extends Controller
{
    /**
     * Handle an incoming registration request.
     *
     * @throws ValidationException
     */
    public function store(Request $request): Response
    {
        $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', 'unique:' . User::class],
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
            'invite_token' => ['nullable','string','max:64'],
            'room_invite' => FocusRoomInvite::rules(),
        ]);

        $user = DB::transaction(function () use ($request) {
            $invitation=BetaAdmission::lockInvitation($request->email,$request->input('invite_token'));
            $user=User::create([
                'name' => $request->name,
                'email' => $request->email,
                'password' => Hash::make($request->string('password')),
            ]);
            // A beta invitation and a room invitation have independent authorization.
            // First approved signup can continue from the same room even on another device.
            $room = FocusRoomInvite::token($request->input('room_invite'))
                ?? ($invitation && $invitation->used_count === 0 ? FocusRoomInvite::token($invitation->focus_room_invite) : null);
            if ($room) $user->forceFill(['pending_focus_invite' => $room])->save();
            BetaAdmission::consume($invitation,$user);
            return $user;
        });

        event(new Registered($user));
        $request->session()->regenerate(true);

        $request->session()->put('pending_registration', [
            'user_id' => $user->getKey(),
            'expires_at' => now()->addHour()->timestamp,
        ]);

        return response()->noContent();
    }
}
