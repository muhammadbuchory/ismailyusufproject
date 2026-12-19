<?php

namespace App\Http\Controllers;

use App\Services\ContactCaptcha;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

final class AccessController extends Controller
{
    public function loginPage(Request $request)
    {
        return $request->user() ? to_route('backend') : Inertia::render('Login');
    }

    public function login(Request $request)
    {
        $data = $request->validate(['identifier' => 'required|string|max:255', 'password' => 'required|string|max:72']);
        $identifier = strtolower($data['identifier']);
        $field = str_contains($identifier, '@') ? 'email' : 'username';

        if (! Auth::attempt([$field => $identifier, 'password' => $data['password']])) {
            throw ValidationException::withMessages(['identifier' => 'The username, email, or password is incorrect.']);
        }
        $request->session()->regenerate();

        return to_route('backend');
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        Inertia::clearHistory();

        return to_route('login');
    }

    public function contact(Request $request)
    {
        $message = $request->validate([
            'name' => 'required|string|min:2|max:150',
            'email' => 'required|email|max:255',
            'subject' => 'required|string|min:3|max:180',
            'message' => 'required|string|min:20|max:5000',
            'consent' => 'accepted',
            'website' => 'prohibited',
        ]);
        $captcha = $request->validate(['captcha' => 'nullable|string|max:4096']);
        ContactCaptcha::verify($request, $captcha['captcha'] ?? null);

        unset($message['consent'], $message['website']);
        DB::table('contact_messages')->insert($message + ['created_at' => now()]);

        return redirect('/contact')->with('contact_sent', true)->setStatusCode(303);
    }

    public function unlock(Request $request)
    {
        $data = $request->validate(['mode' => 'required|in:extended,private', 'code' => 'required|string|max:100']);
        $credential = DB::table('cv_credentials')
            ->where('digest', hash('sha256', $data['code']))
            ->where('mode', $data['mode'])->whereNull('revoked_at')->where('expires_at', '>', now())->first();
        if (! $credential) {
            throw ValidationException::withMessages(['code' => 'This code is invalid or expired.']);
        }
        $request->session()->regenerate();
        $request->session()->put('cv_access.'.$data['mode'], $credential->id);

        return redirect('/cv?mode='.$data['mode'])->setStatusCode(303);
    }
}
