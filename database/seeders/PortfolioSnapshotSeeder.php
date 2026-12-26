<?php

namespace Database\Seeders;

use App\Data\PortfolioSnapshot;
use Illuminate\Database\Seeder;
use RuntimeException;

final class PortfolioSnapshotSeeder extends Seeder
{
    public function run(PortfolioSnapshot $snapshot): void
    {
        if (! app()->environment('local', 'staging', 'testing')) {
            throw new RuntimeException('The portfolio snapshot seeder is for local, staging, and testing databases.');
        }

        $snapshot->restore();
    }
}
