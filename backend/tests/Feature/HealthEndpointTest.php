<?php

namespace Tests\Feature;

use Tests\TestCase;

class HealthEndpointTest extends TestCase
{
    public function test_health_endpoint_returns_the_api_status_contract(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response
            ->assertOk()
            ->assertJsonPath('data.service', config('app.name'))
            ->assertJsonPath('data.status', 'ok')
            ->assertJsonPath('meta.api_version', 'v1')
            ->assertJsonStructure([
                'data' => ['service', 'status'],
                'meta' => ['api_version', 'timestamp'],
            ]);
    }
}
