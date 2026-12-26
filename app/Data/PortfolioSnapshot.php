<?php

namespace App\Data;

use App\Auth\WorkspaceAccess;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

final class PortfolioSnapshot
{
    private const TABLES = [
        'academic_modules', 'workspace_roles', 'users', 'portfolio_settings',
        'academic_records', 'portfolio_media', 'submissions', 'submission_events',
        'contact_messages', 'cv_credentials',
    ];

    private const IMPORT_KEY = 'portfolio_snapshot_import';

    public static function path(): string
    {
        return storage_path('app/portfolio-snapshot.json');
    }

    public function export(): array
    {
        $snapshot = DB::transaction(function () {
            $tables = [];
            foreach (self::TABLES as $table) {
                $tables[$table] = DB::table($table)->get()->map(fn ($row) => (array) $row)->all();
            }
            $tables['portfolio_settings'] = array_values(array_filter(
                $tables['portfolio_settings'], fn ($row) => $row['key'] !== self::IMPORT_KEY,
            ));
            foreach ($tables['users'] as &$user) {
                $user['remember_token'] = null;
            }
            unset($user);

            $disk = Storage::disk('local');
            $files = [];
            foreach ($this->paths($tables) as $path) {
                $contents = $disk->get($path);
                if ($contents === null) {
                    throw new RuntimeException('Snapshot export failed because a referenced file is missing.');
                }
                $files[$path] = base64_encode($contents);
            }

            return ['version' => 1, 'tables' => $tables, 'files' => $files];
        });

        $disk = Storage::build(['driver' => 'local', 'root' => dirname(self::path()), 'visibility' => 'private', 'throw' => true]);
        $temporary = 'portfolio-snapshot-'.bin2hex(random_bytes(8)).'.tmp';
        $disk->put($temporary, json_encode($snapshot, JSON_THROW_ON_ERROR));
        try {
            $disk->move($temporary, basename(self::path()));
        } finally {
            $disk->delete($temporary);
        }

        return array_map('count', $snapshot['tables']) + ['files' => count($snapshot['files'])];
    }

    public function restore(): void
    {
        $contents = is_file(self::path()) ? file_get_contents(self::path()) : false;
        if ($contents === false) {
            throw new RuntimeException('Place the exported portfolio-snapshot.json in storage/app before restoring.');
        }

        $snapshot = json_decode($contents, true, flags: JSON_THROW_ON_ERROR);
        if (($snapshot['version'] ?? null) !== 1 || array_keys($snapshot['tables'] ?? []) !== self::TABLES) {
            throw new RuntimeException('This file is not a supported portfolio snapshot.');
        }

        $tables = $snapshot['tables'];
        $paths = $this->paths($tables);
        $fingerprint = hash('sha256', $contents);
        $disk = Storage::disk('local');
        $written = [];

        try {
            DB::transaction(function () use ($tables, $paths, $snapshot, $disk, $fingerprint, &$written) {
                $applied = DB::table('portfolio_settings')->where('key', self::IMPORT_KEY)->value('value');
                if ($applied !== null && json_decode($applied, true, flags: JSON_THROW_ON_ERROR) === $fingerprint) {
                    return;
                }
                $this->requireFreshTarget();

                foreach ($paths as $path) {
                    $encoded = $snapshot['files'][$path] ?? null;
                    $file = is_string($encoded) ? base64_decode($encoded, true) : false;
                    if ($file === false) {
                        throw new RuntimeException('The snapshot contains a missing or invalid attachment.');
                    }
                    if ($disk->exists($path)) {
                        if ($disk->get($path) !== $file) {
                            throw new RuntimeException('A file at the destination conflicts with the snapshot.');
                        }

                        continue;
                    }
                    $written[] = $path;
                    if (! $disk->put($path, $file)) {
                        throw new RuntimeException('Unable to restore a snapshot attachment.');
                    }
                }

                DB::table('workspace_roles')->delete();
                DB::table('academic_modules')->delete();
                foreach (self::TABLES as $table) {
                    foreach (array_chunk($tables[$table], 100) as $rows) {
                        DB::table($table)->insert($rows);
                    }
                }
                DB::table('portfolio_settings')->insert(['key' => self::IMPORT_KEY, 'value' => json_encode($fingerprint, JSON_THROW_ON_ERROR)]);
            });
        } catch (Throwable $error) {
            $disk->delete($written);

            throw $error;
        }
    }

    private function requireFreshTarget(): void
    {
        foreach (array_diff(self::TABLES, ['workspace_roles', 'academic_modules']) as $table) {
            if (DB::table($table)->exists()) {
                throw new RuntimeException('Use a newly migrated database for the snapshot to protect existing records and IDs.');
            }
        }

        $modules = DB::table('academic_modules')->orderBy('position')->get()->mapWithKeys(
            fn ($module) => [$module->slug => ['title' => $module->title, 'subtitle' => $module->subtitle]],
        )->all();
        $roles = DB::table('workspace_roles')->get();
        $staff = $roles->first();
        $expectedStaff = [
            'panels' => WorkspaceAccess::STAFF_PANELS,
            'modules' => array_keys($modules),
            'actions' => WorkspaceAccess::STAFF_ACTIONS,
        ];
        $permissions = $staff ? json_decode($staff->permissions, true, flags: JSON_THROW_ON_ERROR) : [];
        sort($expectedStaff['modules']);
        if (isset($permissions['modules'])) {
            sort($permissions['modules']);
        }

        if ($modules !== AcademicModules::defaults() || $roles->count() !== 1 || $staff->name !== 'Staff' || $permissions != $expectedStaff) {
            throw new RuntimeException('The destination module or role configuration was changed after migration.');
        }
    }

    private function paths(array $tables): array
    {
        $paths = array_filter([
            ...array_column($tables['portfolio_media'], 'path'),
            ...array_column($tables['submissions'], 'evidence_path'),
        ]);
        foreach ($paths as $path) {
            if (! preg_match('~^(portfolio-media|evidence)/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$~D', $path)) {
                throw new RuntimeException('The snapshot contains an unsupported attachment path.');
            }
        }

        return array_values(array_unique($paths));
    }
}
