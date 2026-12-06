<?php

namespace Tests\Feature;

use App\Actions\Invitations\GenerateInvitationAction;
use App\Enums\EventStatus;
use App\Jobs\GenerateInvitationCardsJob;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\GenerationJob;
use App\Models\Invitee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;
use ZipArchive;

class BulkGenerationTest extends TestCase
{
    use RefreshDatabase;

    public function test_bulk_generation_is_queued_and_produces_a_zip_with_progress(): void
    {
        Queue::fake();
        Storage::fake('local');
        $administrator = User::factory()->create();
        $event = Event::factory()->create(['status' => EventStatus::Active]);
        EventUser::factory()->administrator()->for($administrator)->for($event)->create();
        Invitee::factory()->count(2)->for($event)->create();

        $response = $this->actingAs($administrator)
            ->postJson("/api/v1/events/{$event->id}/generations")
            ->assertAccepted()
            ->assertJsonPath('data.total', 2)
            ->assertJsonPath('data.status', 'pending');

        $generation = GenerationJob::query()->findOrFail($response->json('data.id'));
        Queue::assertPushed(GenerateInvitationCardsJob::class, function (GenerateInvitationCardsJob $job) use ($generation): bool {
            if ($job->generationJobId !== $generation->id) {
                return false;
            }
            $job->handle(app(GenerateInvitationAction::class));

            return true;
        });

        $generation->refresh();
        $this->assertSame('completed', $generation->status->value);
        $this->assertSame(2, $generation->completed);
        Storage::disk('local')->assertExists($generation->output_path);
        $this->assertDatabaseCount('invitations', 2);
        $zip = new ZipArchive;
        $zip->open(Storage::disk('local')->path($generation->output_path));
        $this->assertSame(2, $zip->numFiles);
        $this->assertStringEndsWith('.png', $zip->getNameIndex(0));
        $this->assertStringEndsWith('.png', $zip->getNameIndex(1));
        $this->assertStringStartsWith("\x89PNG\r\n\x1A\n", (string) $zip->getFromIndex(0));
        $this->assertStringStartsWith("\x89PNG\r\n\x1A\n", (string) $zip->getFromIndex(1));
        $zip->close();
    }

    public function test_generation_requires_event_administrator_permission(): void
    {
        Queue::fake();
        $officer = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->for($officer)->for($event)->create();

        $this->actingAs($officer)->postJson("/api/v1/events/{$event->id}/generations")->assertForbidden();
    }
}
