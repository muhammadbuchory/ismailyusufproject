<?php

namespace App\Providers;

use App\Contracts\AcademicContentRepository;
use App\Data\DatabaseAcademicContentRepository;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Events\DiagnosingHealth;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

final class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(AcademicContentRepository::class, DatabaseAcademicContentRepository::class);
    }

    public function boot(): void
    {
        config(['filesystems.disks.local.serve' => false, 'inertia.devtools.enabled' => false]);
        RateLimiter::for('workspace-login', fn (Request $request) => Limit::perMinute(8)->by($request->ip()));
        RateLimiter::for('portfolio-contact', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));
        RateLimiter::for('portfolio-testimonials', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));
        RateLimiter::for('cv-access', fn (Request $request) => Limit::perMinute(8)->by($request->ip()));
        Event::listen(DiagnosingHealth::class, fn () => DB::select('select 1'));
    }
}
