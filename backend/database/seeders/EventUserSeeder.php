<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\EventUser;
use App\Models\User;
use Illuminate\Database\Seeder;

class EventUserSeeder extends Seeder
{
    public function run(): void
    {
        $administrator = User::factory()->platformAdministrator()->create([
            'name' => 'Platform Administrator',
            'email' => 'admin@example.com',
        ]);

        EventUser::factory()
            ->administrator()
            ->for(Event::query()->firstOrFail())
            ->for($administrator)
            ->create();
    }
}
