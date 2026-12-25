<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HabitCompletion extends Model
{
    protected function casts(): array
    {
        return ['completed_on' => 'date:Y-m-d', 'completed_count' => 'float', 'target_count' => 'float',
            'completed_while_frozen' => 'boolean', 'completed_on_time' => 'boolean'];
    }

    public function habit(): BelongsTo { return $this->belongsTo(Habit::class); }
}
