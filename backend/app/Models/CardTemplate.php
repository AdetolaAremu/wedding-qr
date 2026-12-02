<?php

namespace App\Models;

use Database\Factories\CardTemplateFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['event_id', 'background_path', 'layout', 'version'])]
class CardTemplate extends Model
{
    /** @use HasFactory<CardTemplateFactory> */
    use HasFactory;

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['layout' => 'array', 'version' => 'integer'];
    }
}
