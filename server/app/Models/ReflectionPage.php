<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReflectionPage extends Model
{
    protected $guarded = ['id', 'user_id', 'written_on'];

    protected $casts = ['content' => 'array', 'title_ink' => 'array', 'ai_allowed' => 'boolean'];

    public static function readableContext(User $user, ?string $date = null, ?string $from = null, ?string $through = null): array
    {
        if ($user->settings()->value('reflection_ai_mode') === 'private') {
            return [];
        }

        return static::query()->whereBelongsToUser($user)->where('ai_allowed', true)
            ->when($date, fn ($query) => $query->where('written_on', $date))
            ->when($from, fn ($query) => $query->where('written_on', '>=', $from))
            ->when($through, fn ($query) => $query->where('written_on', '<=', $through))
            ->where('preview', '!=', '')->latest('written_on')->latest('id')->limit(5)
            ->get(['written_on', 'preview'])->toArray();
    }

    public function scopeWhereBelongsToUser($query, User $user)
    {
        return $query->where('user_id', $user->id);
    }
}
