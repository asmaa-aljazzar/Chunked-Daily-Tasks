<?php

namespace App\Services;

use App\Models\Plan;
use App\Models\User;

class PlanEntitlements
{
    public static function rules(): array
    {
        return [
            'features' => 'sometimes|required|array:rooms,camera,watch',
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
            'watch' => ['playlists' => $paid && (bool) data_get($plan->features, 'watch.playlists', true), 'max_videos' => $paid ? max(1, min(50, (int) data_get($plan->features, 'watch.max_videos', 50))) : 1],
            'rooms' => [
                'create' => $paid && (bool) data_get($plan->features, 'rooms.create', true),
                'max_participants' => $paid ? max(2, min(200, (int) data_get($plan->features, 'rooms.max_participants', 10))) : 0,
            ],
            'camera' => ['custom_backgrounds' => $paid && (bool) data_get($plan->features, 'camera.custom_backgrounds', true)],
        ];
    }

    public function forUser(User $user): array
    {
        $result = ['rooms' => ['create' => false, 'max_participants' => 0], 'camera' => ['custom_backgrounds' => false], 'watch' => ['playlists' => false, 'max_videos' => 1]];
        foreach (Plan::whereIn('id', $user->activePaidPlanIds())->get() as $plan) {
            $features = $this->forPlan($plan);
            if ($features['rooms']['create']) {
                $result['rooms']['create'] = true;
                $result['rooms']['max_participants'] = max($result['rooms']['max_participants'], $features['rooms']['max_participants']);
            }
            $result['camera']['custom_backgrounds'] = $result['camera']['custom_backgrounds'] || $features['camera']['custom_backgrounds'];
            $result['watch']['playlists'] = $result['watch']['playlists'] || $features['watch']['playlists'];
            $result['watch']['max_videos'] = max($result['watch']['max_videos'], $features['watch']['max_videos']);
        }
        return $result;
    }

    public function roomLimit(User $user): int
    {
        return min($this->forUser($user)['rooms']['max_participants'], max(2, min(200, (int) config('focus_rooms.rollout_member_limit', 6))));
    }
}
