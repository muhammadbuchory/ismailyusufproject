<?php

namespace Database\Seeders;

use App\Data\ConfigAcademicContentRepository;
use App\Data\PortfolioSampleData;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

final class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'staging', 'testing')) {
            throw new RuntimeException('Demo seeding is available only in local, staging, and testing environments.');
        }

        if ($this->command->call('portfolio:initialize', ['--demo' => true]) !== 0) {
            throw new RuntimeException('Unable to initialize portfolio fixtures.');
        }

        $operator = $this->account('qa-admin', 'Administrator');
        $this->account('qa-staff', 'Staff');
        app(PortfolioSampleData::class)->load($operator);

        DB::transaction(function () use ($operator) {
            $this->news();
            $this->testimonials();
            $this->workflow($operator);
            foreach (['cv_modes' => ['extended', 'private'], 'display' => ['directoryPageSize' => 6]] as $key => $value) {
                DB::table('portfolio_settings')->insertOrIgnore(['key' => $key, 'value' => json_encode($value, JSON_THROW_ON_ERROR)]);
            }
            $message = ['email' => 'qa-read@example.test', 'subject' => '[QA] Read message'];
            if (! DB::table('contact_messages')->where($message)->exists()) {
                DB::table('contact_messages')->insert($message + [
                    'name' => '[QA] Read contact', 'message' => 'A dummy message for the read inbox view.',
                    'read_at' => now(), 'created_at' => now(),
                ]);
            }
        }, 3);

        $this->media();
        $this->credentials($operator);
    }

    private function account(string $username, string $role): User
    {
        $password = Str::random(24);
        $user = User::firstOrCreate(['username' => $username], [
            'name' => '[QA] '.$role, 'email' => $username.'@example.test', 'role' => $role, 'password' => $password,
        ]);
        if ($user->role !== $role || $user->email !== $username.'@example.test') {
            throw new RuntimeException("The username {$username} is already in use by another account.");
        }
        if ($user->wasRecentlyCreated && ! app()->environment('testing')) {
            $this->command->warn("Demo login {$username} password {$password}");
        }

        return $user;
    }

    private function news(): void
    {
        $content = collect(app(ConfigAcademicContentRepository::class)->records('news'))->pluck('content', 'id');
        $content['qa-news'] = $content['news-1'];

        $showcase = [
            'title' => '[QA] Student Research Showcase', 'category' => 'Event', 'year' => 2026,
            'date' => '2026-12-20', 'media' => '/images/community.jpg', 'visibility' => 'public',
            'summary' => 'Students present research projects and explain what they learned while developing their methods.',
            'content' => '<p>The showcase gives students an opportunity to present a research question, explain how they investigated it, and discuss what their results can support. The presentations cover a range of approaches, from reviewing literature to building prototypes and collecting observations in the field.</p><p>Visitors can ask students about the choices that shaped each project. The discussions cover how teams gathered evidence, which assumptions they tested, and what they would change if they repeated the study. Students also describe unexpected results and explain how those results influenced their next steps.</p><p>The session closes with feedback from peers and staff. Presenters identify at least one practical improvement to their methods or communication and record follow-up questions for future work. This article is illustrative content for the staging portfolio.</p>',
        ];
        $content['qa-student-research-showcase'] = $showcase['content'];

        DB::table('academic_records')->insertOrIgnore([
            'module' => 'news', 'slug' => 'qa-student-research-showcase', 'visibility' => 'public',
            'position' => 1001, 'data' => json_encode($showcase, JSON_THROW_ON_ERROR),
            'created_at' => now(), 'updated_at' => now(),
        ]);

        $rows = DB::table('academic_records')->where('module', 'news')->whereIn('slug', $content->keys())->lockForUpdate()->get();
        foreach ($rows as $row) {
            $data = json_decode($row->data, true, flags: JSON_THROW_ON_ERROR);
            $oldSample = $row->slug === 'qa-student-research-showcase'
                && ($data['content'] ?? '') === '<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p><p>Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>';
            if (filled($data['content'] ?? null) && ! $oldSample) {
                continue;
            }
            $data['content'] = $content[$row->slug];
            if ($oldSample) {
                $data['summary'] = $showcase['summary'];
            }
            DB::table('academic_records')->where('id', $row->id)->update([
                'data' => json_encode($data, JSON_THROW_ON_ERROR), 'updated_at' => now(),
            ]);
        }
    }

    private function testimonials(): void
    {
        $setting = DB::table('portfolio_settings')->where('key', 'voices');
        $voices = collect(json_decode($setting->lockForUpdate()->value('value'), true, flags: JSON_THROW_ON_ERROR));
        foreach (['published', 'unpublished'] as $status) {
            $id = 'qa-demo-voice-'.$status;
            if (! $voices->contains('id', $id)) {
                $voices->push(['id' => $id, 'name' => '[QA] '.ucfirst($status).' testimonial', 'position' => 'Lecturer', 'institution' => 'Example University', 'quote' => 'Sample testimonial for moderation testing.', 'status' => $status]);
            }
        }
        $setting->update(['value' => $voices->toJson(JSON_THROW_ON_ERROR)]);
    }

    private function workflow(User $operator): void
    {
        $published = DB::table('academic_records')->where(['module' => 'research', 'slug' => 'qa-research'])->first();
        DB::table('submissions')->insertOrIgnore([
            'id' => 'b38d0481-6ca9-4aad-b101-472f9ee1e754', 'user_id' => $operator->id,
            'academic_record_id' => $published->id, 'module' => 'research', 'status' => 'Approved',
            'data' => $published->data, 'created_at' => now(), 'updated_at' => now(),
        ]);
        $samples = DB::table('submissions')->whereIn('id', [
            'b38d0481-6ca9-4aad-b101-472f9ee1e751', 'b38d0481-6ca9-4aad-b101-472f9ee1e752',
            'b38d0481-6ca9-4aad-b101-472f9ee1e753', 'b38d0481-6ca9-4aad-b101-472f9ee1e754',
        ])->get();
        foreach ($samples as $submission) {
            if (! DB::table('submission_events')->where('submission_id', $submission->id)->exists()) {
                DB::table('submission_events')->insert([
                    'submission_id' => $submission->id, 'user_id' => $submission->user_id,
                    'status' => $submission->status, 'feedback' => $submission->feedback, 'created_at' => now(),
                ]);
            }
        }
    }

    private function media(): void
    {
        $disk = Storage::disk('local');
        foreach (['campus', 'community', 'forum'] as $index => $asset) {
            $id = '338d0481-6ca9-4aad-b101-472f9ee1e75'.($index + 1);
            $path = 'portfolio-media/qa-'.$asset.'.jpg';
            $image = file_get_contents(public_path('images/'.$asset.'.jpg'));
            if (! $disk->exists($path) && ! $disk->put($path, $image)) {
                throw new RuntimeException("Unable to store sample image {$asset}.");
            }
            DB::table('portfolio_media')->insertOrIgnore([
                'id' => $id, 'kind' => 'image', 'label' => '[QA] '.ucfirst($asset),
                'path' => $path, 'mime_type' => 'image/jpeg', 'bytes' => strlen($image),
            ]);
        }
    }

    private function credentials(User $operator): void
    {
        foreach (['extended', 'private'] as $mode) {
            $active = DB::table('cv_credentials')->where(['user_id' => $operator->id, 'mode' => $mode])
                ->whereNull('revoked_at')->where('expires_at', '>', now())->exists();
            if ($active) {
                continue;
            }
            $code = Str::random(40);
            DB::table('cv_credentials')->insert([
                'digest' => hash('sha256', $code), 'mode' => $mode,
                'expires_at' => now()->addDays(7), 'user_id' => $operator->id,
            ]);
            if (! app()->environment('testing')) {
                $this->command->warn("Demo {$mode} CV code {$code}");
            }
        }
    }
}
