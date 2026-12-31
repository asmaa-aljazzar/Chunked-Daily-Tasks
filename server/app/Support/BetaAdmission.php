<?php

namespace App\Support;

use App\Models\BetaAccessRequest;
use App\Models\User;
use Illuminate\Validation\ValidationException;

final class BetaAdmission
{
    public static function required(): bool { return (bool) config('app.beta_invite_only', false); }

    // Call inside the same transaction that creates the user.
    public static function lockInvitation(string $email, ?string $token): ?BetaAccessRequest
    {
        if (!self::required()) return null;
        $error = fn() => ValidationException::withMessages(['invite_token'=>'A valid beta invitation is required. Request access to receive one.']);
        if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D',$token)) throw $error();
        $invitation=BetaAccessRequest::query()->where('invite_hash',hash('sha256',$token))->lockForUpdate()->first();
        if (!$invitation || $invitation->status!=='approved' || !$invitation->invite_hash || !$invitation->invite_expires_at || $invitation->invite_expires_at->isPast()
            || $invitation->used_count >= $invitation->max_uses
            || ($invitation->used_count===0 && $invitation->email!==strtolower(trim($email)))
            || !hash_equals($invitation->invite_hash,hash('sha256',$token))) throw $error();
        if ($invitation->used_count>0 && !User::query()->whereKey($invitation->admitted_user_id)->whereNotNull('email_verified_at')->exists()) {
            throw ValidationException::withMessages(['invite_token'=>'Verify the approved email before using this invitation again.']);
        }
        return $invitation;
    }

    public static function consume(?BetaAccessRequest $invitation, User $user): void
    {
        if (!$invitation) return;
        \Illuminate\Support\Facades\DB::table('beta_access_admissions')->insert([
            'beta_access_request_id'=>$invitation->id,'user_id'=>$user->id,'created_at'=>now(),'updated_at'=>now(),
        ]);
        $used=$invitation->used_count+1;
        $exhausted=$used >= $invitation->max_uses;
        $invitation->update(['status'=>$exhausted?'used':'approved','used_count'=>$used,
            'invite_hash'=>$exhausted?null:$invitation->invite_hash,'invite_expires_at'=>$exhausted?null:$invitation->invite_expires_at,
            'admitted_user_id'=>$invitation->admitted_user_id??$user->id,'consumed_at'=>now()]);
    }

    public static function canSignIn(User $user): bool
    {
        if(!self::required() || $user->role==='admin') return true;
        $allowed=array_filter(array_map('trim',explode(',',(string)config('app.beta_access_user_ids',''))));
        return in_array((string)$user->id,$allowed,true) || self::admitted($user);
    }

    public static function admitted(User $user): bool
    {
        return self::required() && \Illuminate\Support\Facades\DB::table('beta_access_admissions')->where('user_id',$user->id)->exists();
    }
}
