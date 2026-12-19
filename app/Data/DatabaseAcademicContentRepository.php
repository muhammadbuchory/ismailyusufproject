<?php

namespace App\Data;

use App\Contracts\AcademicContentRepository;
use Illuminate\Support\Facades\DB;

final class DatabaseAcademicContentRepository implements AcademicContentRepository
{
    public const CV_MODULES = ['education', 'appointments', 'research', 'publications', 'teaching', 'supervision', 'awards', 'memberships', 'industry-experience', 'work-experience', 'publishing', 'conferences', 'intellectual-property', 'community', 'certifications', 'consultancy', 'involvement', 'news'];

    public function setting(string $key, array $default = []): array
    {
        $value = DB::table('portfolio_settings')->where('key', $key)->value('value');

        return $value === null ? $default : json_decode($value, true, flags: JSON_THROW_ON_ERROR);
    }

    public function profile(): array
    {
        return $this->setting('profile') + [
            'name' => 'Ismail Yusuf', 'brandName' => 'Ismail Yusuf', 'initials' => 'IY',
            'role' => '', 'institution' => '', 'country' => '', 'email' => '', 'office' => '',
            'statement' => '', 'bio' => '', 'notice' => '', 'portrait' => '', 'interests' => [], 'socials' => [],
        ];
    }

    public function catalog(): array
    {
        return DB::table('academic_modules')->orderBy('position')->get(['slug', 'title', 'subtitle'])
            ->mapWithKeys(fn ($row) => [$row->slug => ['title' => $row->title, 'subtitle' => $row->subtitle]])->all();
    }

    public function voices(): array
    {
        return array_values(array_filter($this->allVoices(), fn (array $voice) => $voice['status'] === 'published'));
    }

    public function allVoices(): array
    {
        return array_map(fn (array $voice) => $voice + ['status' => 'published'], $this->setting('voices'));
    }

    public static function project(object $row): array
    {
        $data = json_decode($row->data, true, flags: JSON_THROW_ON_ERROR);
        if ($row->module === 'news' && isset($data['content'])) {
            $data['content'] = NewsContent::clean($data['content']);
        }

        return array_merge($data, [
            'id' => $row->slug,
            'visibility' => $row->visibility,
        ]);
    }

    public function records(string $module): array
    {
        return DB::table('academic_records')->where('module', $module)->where('visibility', 'public')
            ->orderBy('position')->orderBy('id')->get()->map(self::project(...))->all();
    }

    public function cv(string $mode): array
    {
        $visibility = match ($mode) {
            'private' => ['public', 'extended', 'private'],
            'extended' => ['public', 'extended'],
            default => ['public'],
        };
        $sections = array_fill_keys(self::CV_MODULES, []);
        $records = DB::table('academic_records')->whereIn('module', self::CV_MODULES)
            ->whereIn('visibility', $visibility)->orderBy('position')->orderBy('id')->get();
        foreach ($records as $record) {
            $sections[$record->module][] = self::project($record);
        }

        return array_filter($sections);
    }

    public function statistics(?array $modules = null): array
    {
        $counts = DB::table('academic_records')->where('visibility', 'public')
            ->selectRaw('module, count(*) as total')->groupBy('module')->pluck('total', 'module');

        $statistics = [
            'publications' => ['label' => 'Publications', 'value' => (int) ($counts['publications'] ?? 0), 'note' => 'Published scholarly works'],
            'research' => ['label' => 'Research projects', 'value' => (int) ($counts['research'] ?? 0), 'note' => 'Published research projects'],
            'supervision' => ['label' => 'Completed supervisions', 'value' => count(array_filter($this->records('supervision'), fn ($r) => ($r['status'] ?? '') === 'Completed')), 'note' => 'Completed work with students'],
            'awards' => ['label' => 'Academic awards', 'value' => (int) ($counts['awards'] ?? 0), 'note' => 'Published academic recognition'],
        ];

        return array_values($modules === null ? $statistics : array_intersect_key($statistics, array_flip($modules)));
    }
}
