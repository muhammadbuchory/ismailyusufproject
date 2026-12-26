<?php

use App\Data\ConfigAcademicContentRepository;
use App\Data\DatabaseAcademicContentRepository;
use App\Data\PortfolioSampleData;
use App\Data\PortfolioSnapshot;
use App\Data\PortfolioSnapshotArchive;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

Artisan::command('portfolio:admin {email} {name} {username?}', function (string $email, string $name, ?string $username = null) {
    $username = strtolower(trim($username ?? (string) $this->ask('Username')));
    $password = $this->secret('Administrator password (8 characters minimum)');
    $confirmation = $this->secret('Confirm password');
    $data = Validator::make(['username' => $username, 'email' => strtolower($email), 'name' => $name, 'password' => $password, 'password_confirmation' => $confirmation], [
        'email' => 'required|email|max:255|unique:users,email',
        'name' => 'required|string|max:255',
        'username' => User::USERNAME_RULE,
        'password' => 'required|string|min:8|max:72|confirmed',
    ])->validate();
    User::create($data + ['role' => 'Administrator']);
    $this->info('Administrator created.');
})->purpose('Provision a portfolio administrator interactively');

Artisan::command('portfolio:initialize {--demo : Import illustrative fixtures for local development}', function () {
    if ($this->option('demo') && ! app()->environment('local', 'staging', 'testing')) {
        $this->error('Demo import is available in local, staging, and testing environments.');

        return 1;
    }
    $fixtures = new ConfigAcademicContentRepository;
    $catalog = app(DatabaseAcademicContentRepository::class)->catalog();
    DB::transaction(function () use ($fixtures, $catalog) {

        if (! $this->option('demo')) {
            return;
        }
        foreach (['profile' => $fixtures->profile() + ['portrait' => '/images/portrait.jpg'], 'voices' => $fixtures->voices()] as $key => $value) {
            DB::table('portfolio_settings')->insertOrIgnore(['key' => $key, 'value' => json_encode($value, JSON_THROW_ON_ERROR)]);
        }
        foreach (array_keys($catalog) as $module) {
            foreach ($fixtures->records($module) as $position => $record) {
                DB::table('academic_records')->insertOrIgnore([
                    'module' => $module, 'slug' => $record['id'], 'visibility' => $record['visibility'],
                    'position' => $position, 'data' => json_encode($record, JSON_THROW_ON_ERROR),
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        }
    });
    $this->info('Portfolio initialized.');
})->purpose('Initialize the module catalog and optionally import local demonstration data');

Artisan::command('portfolio:samples {operator : Administrator email or username}', function (string $operator) {
    if (! app()->environment('local', 'testing')) {
        $this->error('Sample data can only be loaded in local or testing environments.');

        return 1;
    }
    $operator = strtolower(trim($operator));
    $user = User::query()
        ->where(str_contains($operator, '@') ? 'email' : 'username', $operator)
        ->where('role', 'Administrator')->first();
    if (! $user) {
        $this->error('The administrator account was not found.');

        return 1;
    }
    app(PortfolioSampleData::class)->load($user);
    $this->info('Labeled QA preview data is available.');
})->purpose('Load labeled samples for local dashboard and frontend testing');

Artisan::command('portfolio:snapshot', function () {
    $counts = app(PortfolioSnapshot::class)->export();
    $this->info('Private snapshot exported to storage/app/portfolio-snapshot.json.');
    $this->table(['Data', 'Count'], array_map(null, array_keys($counts), array_values($counts)));
})->purpose('Export current application data and referenced files for the snapshot seeder');

Artisan::command('portfolio:snapshot-lock', function () {
    app(PortfolioSnapshotArchive::class)->lock((string) $this->secret('Snapshot key'));
    $this->info('Encrypted snapshot saved in database/seeders.');
})->purpose('Encrypt the private snapshot for repository transport');

Artisan::command('portfolio:snapshot-unlock', function () {
    app(PortfolioSnapshotArchive::class)->unlock((string) $this->secret('Snapshot key'));
    $this->info('Private snapshot restored to storage/app/portfolio-snapshot.json.');
})->purpose('Decrypt the repository snapshot to private storage');
