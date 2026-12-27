<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Decoration extends Model
{
    protected $fillable = ['user_id', 'name', 'motif', 'frame', 'primary_color', 'secondary_color', 'season', 'starts_on', 'ends_on', 'is_active'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function availableOn(\Carbon\CarbonImmutable $day, bool $birthdayMode = false): bool
    {
        if (!$this->is_active) return false;
        $date = $day->toDateString();
        return match ($this->season) {
            'winter' => in_array((int) $day->month, [12, 1, 2], true),
            'spring' => in_array((int) $day->month, [3, 4, 5], true),
            'summer' => in_array((int) $day->month, [6, 7, 8], true),
            'autumn' => in_array((int) $day->month, [9, 10, 11], true),
            'birthday' => $birthdayMode,
            'custom' => $this->starts_on && $this->ends_on && $this->starts_on <= $date && $this->ends_on >= $date,
            default => true,
        };
    }
}
