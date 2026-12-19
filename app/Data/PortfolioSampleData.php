<?php

namespace App\Data;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

final class PortfolioSampleData
{
    public function load(User $operator): void
    {
        $fixtures = new ConfigAcademicContentRepository;
        $evidencePaths = [];
        try {
            DB::transaction(function () use ($fixtures, $operator, &$evidencePaths) {
                $catalog = app(DatabaseAcademicContentRepository::class)->catalog();
                foreach (array_keys($catalog) as $module) {
                    $sample = $fixtures->records($module)[0];
                    $sample['title'] = '[QA] '.$sample['title'];
                    $sample['summary'] = 'Sample content for testing. '.$sample['summary'];
                    $this->record($module, 'qa-'.$module, 'public', $sample);
                }

                foreach (['extended', 'private'] as $mode) {
                    $this->record('research', 'qa-cv-'.$mode, $mode, [
                        'title' => '[QA] '.ucfirst($mode).' CV record', 'category' => 'QA preview',
                        'year' => (int) now()->year, 'summary' => 'Sample data for checking restricted CV access.',
                    ]);
                }

                foreach (['Draft', 'Pending Review', 'Rejected'] as $status) {
                    $id = match ($status) {
                        'Draft' => 'b38d0481-6ca9-4aad-b101-472f9ee1e751',
                        'Pending Review' => 'b38d0481-6ca9-4aad-b101-472f9ee1e752',
                        'Rejected' => 'b38d0481-6ca9-4aad-b101-472f9ee1e753',
                    };
                    if (DB::table('submissions')->where('id', $id)->exists()) {
                        continue;
                    }
                    $path = 'evidence/'.Str::uuid().'.png';
                    $image = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=');
                    if (! Storage::disk('local')->put($path, $image)) {
                        throw new RuntimeException('Unable to save the QA evidence file.');
                    }
                    $evidencePaths[] = $path;

                    DB::table('submissions')->insert([
                        'id' => $id, 'user_id' => $operator->id, 'module' => 'research', 'status' => $status,
                        'data' => json_encode([
                            'title' => '[QA] Research submission – '.$status, 'category' => 'QA preview',
                            'year' => (int) now()->year, 'summary' => 'Sample submission for checking dashboard tables and review.',
                            'visibility' => 'public', 'area' => 'Portfolio QA',
                        ], JSON_THROW_ON_ERROR),
                        'feedback' => $status === 'Rejected' ? 'Sample decision. Please review the supporting evidence.' : null,
                        'evidence_path' => $path, 'evidence_name' => 'qa-sample.png', 'evidence_size' => strlen($image),
                        'created_at' => now(), 'updated_at' => now(),
                    ]);
                }

                DB::table('portfolio_settings')->insertOrIgnore([
                    'key' => 'profile', 'value' => json_encode([
                        'name' => 'Ismail Yusuf', 'brandName' => 'Ismail Yusuf', 'initials' => 'IY',
                        'statement' => "Advancing knowledge.\nCreating meaningful impact.",
                        'bio' => 'Sample profile for checking the public portfolio. Replace this preview with the verified academic biography.',
                        'notice' => 'QA preview. Entries prefixed with [QA] are sample data.',
                    ], JSON_THROW_ON_ERROR),
                ]);

                DB::table('portfolio_settings')->insertOrIgnore([
                    'key' => 'voices', 'value' => json_encode([[
                        'id' => 'qa-testimonial', 'name' => '[QA] Sample testimonial', 'position' => 'QA preview',
                        'institution' => '', 'quote' => 'Sample quote used to verify the public testimonials page.',
                    ]], JSON_THROW_ON_ERROR),
                ]);

                $message = ['email' => 'portfolio-qa@example.test', 'subject' => '[QA] Contact inbox preview'];
                if (! DB::table('contact_messages')->where($message)->exists()) {
                    DB::table('contact_messages')->insert($message + [
                        'name' => 'Sample visitor', 'message' => 'Sample message for verifying the dashboard inbox.', 'created_at' => now(),
                    ]);
                }
            });
        } catch (Throwable $error) {
            Storage::disk('local')->delete($evidencePaths);

            throw $error;
        }
    }

    private function record(string $module, string $slug, string $visibility, array $data): void
    {
        DB::table('academic_records')->insertOrIgnore([
            'module' => $module, 'slug' => $slug, 'visibility' => $visibility,
            'position' => 1000, 'data' => json_encode($data, JSON_THROW_ON_ERROR),
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }
}
