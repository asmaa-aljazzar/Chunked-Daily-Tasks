<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Theme;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Models\User;
use App\Models\FocusRoom;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SessionUserController extends Controller
{
    public function uploadAvatar(Request $request): JsonResponse
    {
        $request->validate(['avatar'=>['required','file','image','mimes:jpg,jpeg,png,webp','max:5120','dimensions:max_width=2048,max_height=2048']]);
        $file = $request->file('avatar');
        $info = @getimagesize($file->getRealPath());
        $extension = match ($info[2] ?? null) { IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp', default => null };
        abort_unless($extension, 422, 'Choose a JPEG, PNG or WebP image.');
        $userId = $request->user()->id;
        $path = "avatars/{$userId}/".Str::uuid().'.'.$extension;
        $disk=\App\Support\PrivateUploadStorage::disk();
        abort_unless($disk->putFileAs("avatars/{$userId}", $file, basename($path)), 500, 'Could not save your image.');
        try {
            [$old, $user] = DB::transaction(function () use ($userId, $path) {
                $user=User::lockForUpdate()->findOrFail($userId);
                $old=$user->avatar_path;
                $user->forceFill(['avatar_path'=>$path])->save();
                return [$old, $user];
            });
        } catch (\Throwable $error) { $disk->delete($path); throw $error; }
        if ($this->ownedPath($userId, $old)) $disk->delete($old);
        return response()->json(['avatar_url'=>$user->avatar_url])->header('Cache-Control','private, no-store');
    }

    public function removeAvatar(Request $request): JsonResponse
    {
        $userId=$request->user()->id;
        $old=DB::transaction(function () use ($userId) {
            $user=User::lockForUpdate()->findOrFail($userId);
            $old=$user->avatar_path;
            $user->forceFill(['avatar_path'=>null])->save();
            return $old;
        });
        if ($this->ownedPath($userId, $old)) \App\Support\PrivateUploadStorage::disk()->delete($old);
        return response()->json(['avatar_url'=>null])->header('Cache-Control','private, no-store');
    }

    private function ownedPath(int $userId, ?string $path): bool
    {
        return $path !== null && preg_match('#^avatars/'.$userId.'/[a-f0-9-]{36}\\.(jpg|png|webp)$#D', $path) === 1;
    }

    public function avatar(Request $request, User $user)
    {
        $viewer=$request->user();
        if ($viewer->id !== $user->id) {
            $cutoff=now()->subSeconds(config('focus_rooms.reconnect_seconds',90));
            $active=fn($query, $id)=>$query->where('user_id',$id)->whereNull('left_at')->where('last_seen_at','>=',$cutoff);
            abort_unless(FocusRoom::query()->whereHas('memberships',fn($q)=>$active($q,$viewer->id))
                ->whereHas('memberships',fn($q)=>$active($q,$user->id))->exists(),404);
        }
        $path=$user->avatar_path;
        $disk=\App\Support\PrivateUploadStorage::disk();
        abort_unless($this->ownedPath($user->id, $path) && $disk->exists($path), 404);
        $mime=match(pathinfo($path,PATHINFO_EXTENSION)) {'jpg'=>'image/jpeg','png'=>'image/png','webp'=>'image/webp'};
        return \App\Support\PrivateUploadStorage::response($path, ['Content-Type'=>$mime,'Content-Disposition'=>'inline','Cache-Control'=>'private, no-store','X-Content-Type-Options'=>'nosniff']);
    }
    
    public function updateProfile(Request $request): JsonResponse
    {
        $request->merge(['name'=>is_string($request->input('name'))?trim($request->input('name')):$request->input('name')]);
        $data=$request->validate(['name'=>['required','string','max:100']]);
        $user=$request->user();
        $user->update(['name'=>$data['name']]);
        return response()->json(['name'=>$user->name])->header('Cache-Control','private, no-store');
    }
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $isPremium = $user->hasPremiumSubscription();
        $payload = [...$user->toArray(), 'is_premium' => $isPremium, 'beta_test_access' => $user->hasBetaTestAccess()];

        if ($user->role === 'user' && $user->hasVerifiedEmail()) {
            $settings = $user->settings()->first();
            $payload['appearance_testing_available']=\App\Support\AppearanceTesting::available($user);
            $payload['show_chunk_remaining_time'] = (bool) $settings?->show_chunk_remaining_time;
            $payload['navigation_position'] = $settings?->navigation_position ?? 'sidebar';
            $payload['language'] = $settings?->language ?? 'en';
            $payload['timezone'] = $settings?->timezone ?? 'Asia/Amman';
            $payload['sprout_style'] = \App\Support\SproutStyle::effective($settings?->sprout_style,\App\Support\SproutStyle::catalog($user));
            $focusAnswer=\Illuminate\Support\Facades\DB::table('onboarding_answers')->where('user_id',$user->id)->where('question_key','focus_minutes')->value('answer');
            $focusMinutes=json_decode($focusAnswer??'null',true);
            $payload['default_focus_minutes']=is_int($focusMinutes)&&$focusMinutes>=5&&$focusMinutes<=120?$focusMinutes:25;
            $payload['onboarding'] = ['completed' => $settings?->onboarded_at !== null, 'skipped' => $settings?->onboarding_skipped_at !== null];
            $theme = Theme::effectiveFor($user,$settings);
            $payload['appearance'] = ['theme' => $theme, 'mode' => $settings?->theme_mode ?? 'light', 'daytimeMode' => $settings?->daytime_mode ?? 'auto'];
        }

        return response()->json($payload);
    }
}
