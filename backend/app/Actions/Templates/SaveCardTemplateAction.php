<?php

namespace App\Actions\Templates;

use App\Models\CardTemplate;
use App\Models\Event;
use Illuminate\Http\UploadedFile;

class SaveCardTemplateAction
{
    /** @param array<string, mixed> $layout */
    public function handle(Event $event, ?UploadedFile $background, array $layout): CardTemplate
    {
        $existing = $event->cardTemplate;
        $path = $background?->store("templates/{$event->id}", 'local')
            ?? $existing?->background_path
            ?? 'default:access-card.jpeg';

        return CardTemplate::query()->updateOrCreate(
            ['event_id' => $event->id],
            [
                'background_path' => $path,
                'layout' => $layout,
                'version' => ($existing?->version ?? 0) + 1,
            ],
        );
    }
}
