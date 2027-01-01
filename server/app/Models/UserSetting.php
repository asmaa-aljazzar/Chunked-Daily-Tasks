<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserSetting extends Model
{
    protected function casts(): array
    {
        return [
            'theme_mode' => 'string',
            'show_chunk_remaining_time' => 'boolean',
            'beta_testing_enabled' => 'boolean',
            'special_decoration_enabled' => 'boolean',
            'decoration_edges' => 'boolean',
            'sprout_style' => 'array',
            'decoration_cover_backdrop' => 'boolean',
            'workspace_card_opacity'=>'integer',
            'decoration_profile_enabled' => 'boolean',
            'decoration_event_responses' => 'array',
            'event_appearance_choices' => 'array',
            'decoration_real_motion' => 'boolean',
            'decoration_frame_animated' => 'boolean',
            'local_time_location' => 'array',
            'local_times_onboarding_seen' => 'boolean',
        ];
    }

    public function theme(): BelongsTo
    {
        return $this->belongsTo(Theme::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
