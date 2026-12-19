<?php

use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$kernel = $app->make(Kernel::class);
$kernel->bootstrap();

if (! $app->environment('testing') || config('database.default') !== 'sqlite' || ! getenv('PORTFOLIO_BROWSER_PASSWORD')) {
    fwrite(STDERR, "Browser fixtures require the isolated test environment.\n");
    exit(1);
}

$kernel->call('migrate', ['--force' => true]);
$kernel->call('portfolio:initialize', ['--demo' => true]);

foreach (['staff' => 'Staff', 'admin' => 'Administrator'] as $key => $role) {
    User::create([
        'name' => $role, 'username' => $key, 'email' => $key.'@example.test',
        'password' => getenv('PORTFOLIO_BROWSER_PASSWORD'), 'role' => $role,
    ]);
}

foreach (config('academic.restricted') as $mode => $records) {
    foreach ($records as $record) {
        DB::table('academic_records')->insert([
            'module' => 'research', 'slug' => $record['id'], 'visibility' => $mode,
            'data' => json_encode($record, JSON_THROW_ON_ERROR),
        ]);
    }
}
