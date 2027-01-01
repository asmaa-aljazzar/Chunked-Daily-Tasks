<?php

namespace App\Services;

use App\Models\Plan;
use App\Models\User;

class PlanEntitlements
{
    public static function rules(): array
    {
        return [
            'features' => 'sometimes|required|array:rooms,camera,watch,ai,decorations',
            'features.decorations' => 'sometimes|required|array:custom,animated_frame,sprout_accessories',
            'features.decorations.animated_frame' => 'sometimes|required|boolean',
            'features.decorations.custom' => 'sometimes|required|boolean',
            'features.decorations.sprout_accessories' => 'sometimes|required|boolean',
            'features.ai' => 'sometimes|required|array:daily_requests',
            'features.ai.daily_requests' => 'sometimes|required|integer|between:0,1000',
            'features.watch' => 'sometimes|required|array:playlists,max_videos',
            'features.watch.playlists' => 'sometimes|required|boolean',
            'features.watch.max_videos' => 'sometimes|required|integer|between:1,50',
            'features.rooms' => 'sometimes|required|array:create,max_participants',
            'features.rooms.create' => 'sometimes|required|boolean',
            'features.rooms.max_participants' => 'sometimes|required|integer|between:2,200',
            'features.camera' => 'sometimes|required|array:custom_backgrounds',
            'features.camera.custom_backgrounds' => 'sometimes|required|boolean',
        ];
    }

    public function forPlan(Plan $plan): array
    {
        $paid = (float) $plan->price > 0;
        return [
            'ai' => ['daily_requests' => max(0, min(1000, (int) data_get($plan->features, 'ai.daily_requests', config($paid ? 'services.gemini.premium_daily_limit' : 'services.gemini.daily_limit', $paid ? 50 : 5))))],
            'watch' => ['playlists' => $paid && (bool) data_get($plan->features, 'watch.playlists', true), 'max_videos' => $paid ? max(1, min(50, (int) data_get($plan->features, 'watch.max_videos', 50))) : 1],
            'rooms' => [
                'create' => $paid && (bool) data_get($plan->features, 'rooms.create', true),
                'max_participants' => $paid ? max(2, min(200, (int) data_get($plan->features, 'rooms.max_participants', 10))) : 0,
            ],
            'decorations' => ['custom' => $paid && (bool) data_get($plan->features, 'decorations.custom', true), 'animated_frame' => $paid && (bool) data_get($plan->features, 'decorations.animated_frame', true), 'sprout_accessories'=>$paid && (bool) data_get($plan->features,'decorations.sprout_accessories',true)],
            'camera' => ['custom_backgrounds' => $paid && (bool) data_get($plan->features, 'camera.custom_backgrounds', true)],
        ];
    }

    public function forUser(User $user): array
    {
        $result = ['decorations' => ['custom' => false, 'animated_frame' => false, 'sprout_accessories'=>false], 'rooms' => ['create' => false, 'max_participants' => 0], 'camera' => ['custom_backgrounds' => false], 'watch' => ['playlists' => false, 'max_videos' => 1]];
        $plans = Plan::whereIn('id', $user->activePaidPlanIds())->get();
        $free = Plan::where('is_active', true)->where('price', 0)->latest('id')->first();
        $result['ai'] = ['daily_requests' => $plans->isEmpty() ? ($free ? $this->forPlan($free)['ai']['daily_requests'] : max(0, (int) config('services.gemini.daily_limit', 5))) : 0];
        foreach ($plans as $plan) {
            $features = $this->forPlan($plan);
            $result['ai']['daily_requests'] = max($result['ai']['daily_requests'], $features['ai']['daily_requests']);
            if ($features['rooms']['create']) {
                $result['rooms']['create'] = true;
                $result['rooms']['max_participants'] = max($result['rooms']['max_participants'], $features['rooms']['max_participants']);
            }
            $result['decorations']['custom'] = $result['decorations']['custom'] || $features['decorations']['custom'];
            $result['decorations']['animated_frame'] = $result['decorations']['animated_frame'] || $features['decorations']['animated_frame'];
            $result['decorations']['sprout_accessories'] = $result['decorations']['sprout_accessories'] || $features['decorations']['sprout_accessories'];
            $result['camera']['custom_backgrounds'] = $result['camera']['custom_backgrounds'] || $features['camera']['custom_backgrounds'];
            $result['watch']['playlists'] = $result['watch']['playlists'] || $features['watch']['playlists'];
            $result['watch']['max_videos'] = max($result['watch']['max_videos'], $features['watch']['max_videos']);
        }
        if ($user->hasBetaTestAccess()) {
            // Temporary capability floor, never a paid plan or ownership record.
            $result['ai']['daily_requests'] = max(50, $result['ai']['daily_requests']);
            $result['rooms'] = ['create'=>true, 'max_participants'=>max(10, $result['rooms']['max_participants'])];
            $result['watch'] = ['playlists'=>true, 'max_videos'=>50];
            $result['decorations'] = ['custom'=>true, 'animated_frame'=>true, 'sprout_accessories'=>true];
            $result['camera'] = ['custom_backgrounds'=>true];
        }
        return $result;
    }

    // Room members read an already shared queue using the creator's access.
    // Do not grant the viewer premium features or bypass personal session checks.
    public function roomWatch(User $creator): array
    {
        $watch = $this->forUser($creator)['watch'];
        if (\App\Support\AppearanceTesting::available($creator)
            && (bool) $creator->settings()->value('beta_testing_enabled')) {
            return ['playlists' => true, 'max_videos' => 50];
        }
        return $watch;
    }

    public function roomLimit(User $user): int
    {
        return min($this->forUser($user)['rooms']['max_participants'], max(2, min(200, (int) config('focus_rooms.rollout_member_limit', 6))));
    }
}
