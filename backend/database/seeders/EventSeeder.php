<?php

namespace Database\Seeders;

use App\Models\Event;
use Illuminate\Database\Seeder;

class EventSeeder extends Seeder
{
    public function run(): void
    {
        Event::factory()->create([
            'name' => 'Demo Wedding',
            'couple_names' => 'Ada & Tunde',
            'venue' => 'Lagos, Nigeria',
        ]);
    }
}
