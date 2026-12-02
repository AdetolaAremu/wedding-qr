<?php

namespace Tests\Feature;

use App\Enums\EventRole;
use App\Models\Event;
use App\Models\EventUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_log_in_with_valid_credentials(): void
    {
        $user = User::factory()->create();
        $event = Event::factory()->create();
        EventUser::factory()->for($user)->for($event)->administrator()->create();

        $response = $this->spaPost('/api/v1/auth/login', [
            'email' => mb_strtoupper($user->email),
            'password' => 'password',
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.email', $user->email)
            ->assertJsonPath('data.event_assignments.0.event_id', $event->id)
            ->assertJsonPath('data.event_assignments.0.role', EventRole::Administrator->value)
            ->assertJsonPath('meta.message', 'Authenticated successfully.');
        $this->assertAuthenticatedAs($user);
    }

    public function test_login_rejects_invalid_credentials_without_revealing_the_account_state(): void
    {
        User::factory()->create(['email' => 'member@example.com']);

        $response = $this->spaPost('/api/v1/auth/login', [
            'email' => 'member@example.com',
            'password' => 'incorrect-password',
        ]);

        $response
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email'])
            ->assertJsonPath('errors.email.0', 'The provided credentials are incorrect.');
        $this->assertGuest();
    }

    public function test_login_requires_email_and_password(): void
    {
        $this->spaPost('/api/v1/auth/login')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_guest_cannot_read_the_current_user(): void
    {
        $this->withHeader('Origin', 'http://localhost:3000')
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();
    }

    public function test_authenticated_user_can_read_their_current_profile(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->withHeader('Origin', 'http://localhost:3000')
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.email', $user->email);
    }

    public function test_authenticated_user_can_log_out(): void
    {
        $user = User::factory()->create();

        $this->spaPost('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertOk();

        $this->withHeader('Origin', 'http://localhost:3000')
            ->deleteJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('data', null)
            ->assertJsonPath('meta.message', 'Logged out successfully.');

        $this->withHeader('Origin', 'http://localhost:3000')
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();
        $this->assertGuest('web');
    }

    public function test_login_is_rate_limited(): void
    {
        $payload = [
            'email' => 'rate-limited@example.com',
            'password' => 'incorrect-password',
        ];

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->spaPost('/api/v1/auth/login', $payload)->assertUnprocessable();
        }

        $this->spaPost('/api/v1/auth/login', $payload)->assertTooManyRequests();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function spaPost(string $uri, array $data = []): TestResponse
    {
        return $this->withHeader('Origin', 'http://localhost:3000')->postJson($uri, $data);
    }
}
