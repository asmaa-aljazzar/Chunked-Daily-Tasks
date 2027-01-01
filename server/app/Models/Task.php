<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Task extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'chunk_id',
        'goal_id',
        'chunk_name_snapshot',
        'title',
        'description',
        'planned_date',
        'pinned',
        'priority',
        'estimated_minutes',
        'completed_at',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'planned_date' => 'date:Y-m-d',
            'pinned' => 'boolean',
            'estimated_minutes' => 'integer',
            'completed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo { return $this->belongsTo(User::class); }
    public function chunk(): BelongsTo { return $this->belongsTo(Chunk::class); }
    public function goal(): BelongsTo { return $this->belongsTo(Goal::class); }
    public function checklistItems(): HasMany { return $this->hasMany(TaskChecklistItem::class); }
}
