<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

final class ContactCaptcha
{
    public static function required(): bool
    {
        return app()->environment('production') || filled(config('services.recaptcha.site_key'))
            || filled(config('services.recaptcha.secret_key'));
    }

    public static function siteKey(): ?string
    {
        $key = config('services.recaptcha.site_key');

        return filled($key) && filled(config('services.recaptcha.secret_key')) ? $key : null;
    }

    public static function question(Request $request, string $sessionKey = 'contact_challenge'): ?string
    {
        if (! self::usesLocalChallenge()) {
            return null;
        }

        $left = random_int(1, 9);
        $right = random_int(1, 9);
        $request->session()->put($sessionKey, ['answer' => (string) ($left + $right), 'expires' => now()->addMinutes(15)->timestamp]);

        return "What is {$left} + {$right}?";
    }

    private static function usesLocalChallenge(): bool
    {
        return app()->environment('local') && ! self::required();
    }

    public static function verify(Request $request, ?string $token, string $sessionKey = 'contact_challenge'): void
    {
        if (self::usesLocalChallenge()) {
            $challenge = $request->session()->pull($sessionKey);
            if ($challenge === null || $challenge['expires'] <= now()->timestamp || $token !== $challenge['answer']) {
                throw ValidationException::withMessages(['captcha' => 'Answer the new verification question and try again.']);
            }

            return;
        }

        if (! self::required()) {
            return;
        }

        $unavailable = 'Verification is temporarily unavailable. Please try again later.';
        if (self::siteKey() === null) {
            throw ValidationException::withMessages(['captcha' => $unavailable]);
        }

        if (blank($token)) {
            throw ValidationException::withMessages(['captcha' => 'Please complete the reCAPTCHA verification.']);
        }

        try {
            $response = Http::asForm()->timeout(5)->post('https://www.google.com/recaptcha/api/siteverify', [
                'secret' => config('services.recaptcha.secret_key'),
                'response' => $token,
            ]);
        } catch (ConnectionException) {
            throw ValidationException::withMessages(['captcha' => $unavailable]);
        }

        if (! $response->successful() || ! is_bool($response->json('success'))) {
            throw ValidationException::withMessages(['captcha' => $unavailable]);
        }

        if ($response->json('success') !== true) {
            throw ValidationException::withMessages(['captcha' => 'Verification failed or expired. Please complete reCAPTCHA again.']);
        }
    }
}
