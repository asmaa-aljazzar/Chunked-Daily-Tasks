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
        ]);

        $user = DB::transaction(function () use ($request) {
            $invitation=BetaAdmission::lockInvitation($request->email,$request->input('invite_token'));
            $user=User::create([
                'name' => $request->name,
                'email' => $request->email,
                'password' => Hash::make($request->string('password')),
            ]);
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
