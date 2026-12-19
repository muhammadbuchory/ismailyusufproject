<?php

namespace App\Data;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

final class AcademicModules
{
    private const MODULES = [
        'education' => ['institution', 'period', 'start', 'end', 'thesis', 'supervisor', 'abstract'],
        'appointments' => ['institution', 'role', 'period', 'start', 'end', 'location', 'statusLabel'],
        'industry-experience' => ['institution', 'role', 'period', 'start', 'end', 'location', 'area', 'statusLabel'],
        'work-experience' => ['institution', 'role', 'period', 'start', 'end', 'location', 'statusLabel'],
        'memberships' => ['institution', 'role', 'type', 'reference', 'period', 'start', 'end', 'statusLabel', 'url'],
        'awards' => ['institution', 'type', 'period', 'date', 'location', 'reference', 'url'],
        'publishing' => ['institution', 'journal', 'role', 'period', 'start', 'end', 'reference', 'url'],
        'conferences' => ['institution', 'role', 'period', 'date', 'location', 'type', 'url'],
        'intellectual-property' => ['institution', 'type', 'reference', 'date', 'period', 'statusLabel', 'url'],
        'community' => ['institution', 'role', 'period', 'start', 'end', 'location', 'area', 'url'],
        'certifications' => ['institution', 'type', 'reference', 'period', 'date', 'end', 'url'],
        'consultancy' => ['institution', 'role', 'period', 'start', 'end', 'area', 'location', 'url'],
        'involvement' => ['institution', 'role', 'period', 'start', 'end', 'location', 'area', 'url'],
        'research' => ['institution', 'area', 'statusLabel', 'period', 'funding', 'scheme', 'reference', 'start', 'end', 'team', 'objectives', 'keywords', 'url'],
        'publications' => ['authors', 'journal', 'type', 'indexing', 'citation', 'abstract', 'reference', 'url'],
        'teaching' => ['code', 'credits', 'institution', 'language', 'mode', 'period', 'url'],
        'supervision' => ['institution', 'area', 'role', 'statusLabel', 'type', 'period', 'start', 'end'],
        'news' => ['institution', 'location', 'date', 'media', 'video', 'url'],
    ];

    private const FIELDS = [
        'institution' => ['Institution / organization', 'text', 'nullable|string|max:255'],
        'role' => ['Role', 'text', 'nullable|string|max:255'],
        'period' => ['Display period', 'text', 'nullable|string|max:100'],
        'start' => ['Start date', 'date', 'nullable|date_format:Y-m-d'],
        'end' => ['End or expiry date', 'date', 'nullable|date_format:Y-m-d'],
        'date' => ['Date', 'date', 'nullable|date_format:Y-m-d'],
        'location' => ['Location', 'text', 'nullable|string|max:255'],
        'statusLabel' => ['Academic status', 'text', 'nullable|string|max:80'],
        'type' => ['Type / level', 'text', 'nullable|string|max:120'],
        'reference' => ['Reference number', 'text', 'nullable|string|max:255'],
        'url' => ['External URL', 'url', 'nullable|url:http,https|max:1000'],
        'thesis' => ['Thesis', 'text', 'nullable|string|max:500'],
        'supervisor' => ['Supervisor', 'text', 'nullable|string|max:255'],
        'abstract' => ['Abstract', 'textarea', 'nullable|string|max:10000'],
        'area' => ['Area / field of study', 'text', 'nullable|string|max:255'],
        'funding' => ['Funding', 'text', 'nullable|string|max:255'],
        'scheme' => ['Scheme', 'text', 'nullable|string|max:255'],
        'team' => ['Team (one per line)', 'list', 'nullable|array|max:30', 'required|string|max:200'],
        'objectives' => ['Objectives (one per line)', 'list', 'nullable|array|max:30', 'required|string|max:500'],
        'keywords' => ['Keywords (one per line)', 'list', 'nullable|array|max:30', 'required|string|max:100'],
        'authors' => ['Authors', 'text', 'nullable|string|max:1000'],
        'journal' => ['Journal / publisher', 'text', 'nullable|string|max:255'],
        'indexing' => ['Indexing', 'text', 'nullable|string|max:120'],
        'citation' => ['Citation', 'textarea', 'nullable|string|max:2000'],
        'code' => ['Course code', 'text', 'nullable|string|max:60'],
        'credits' => ['Credits', 'number', 'nullable|integer|between:0,100'],
        'language' => ['Language', 'text', 'nullable|string|max:120'],
        'mode' => ['Delivery mode', 'text', 'nullable|string|max:80'],
        'media' => ['Image', 'image'],
        'video' => ['Video', 'video'],
    ];

    public static function defaults(): array
    {
        $catalog = (new ConfigAcademicContentRepository)->catalog();
        $catalog += [
            'research' => ['title' => 'Research', 'subtitle' => 'Research projects and collaboration'],
            'publications' => ['title' => 'Publications', 'subtitle' => 'Published academic work'],
            'teaching' => ['title' => 'Teaching', 'subtitle' => 'Courses and academic instruction'],
            'supervision' => ['title' => 'Supervision', 'subtitle' => 'Student projects and research mentoring'],
            'news' => ['title' => 'News & Events', 'subtitle' => 'Academic announcements and activities'],
        ];

        return array_map(fn ($item) => array_intersect_key($item, array_flip(['title', 'subtitle'])), $catalog);
    }

    public static function forms(): array
    {
        return array_map(fn ($keys) => array_map(fn ($key) => [
            'name' => $key, 'label' => self::FIELDS[$key][0], 'type' => self::FIELDS[$key][1],
        ], $keys), self::MODULES);
    }

    public static function mediaRules(string $kind): array
    {
        $assetPattern = $kind === 'image'
            ? '~^/images/[a-zA-Z0-9/_-]+\.(?:webp|jpe?g|png)$~D'
            : '~^/videos/[a-zA-Z0-9/_-]+\.(?:mp4|webm)$~D';

        return ['nullable', 'string', 'max:200', function ($attribute, $value, $fail) use ($kind, $assetPattern) {
            if (preg_match($assetPattern, $value)) {
                return;
            }
            $prefix = '/portfolio-media/';
            if (str_starts_with($value, $prefix)) {
                $id = substr($value, strlen($prefix));
                if (Str::isUuid($id)
                    && DB::table('portfolio_media')->where('id', $id)->where('kind', $kind)->exists()) {
                    return;
                }
            }
            $fail("Choose a valid {$kind} from the media library or enter a local asset path.");
        }];
    }

    public static function rules(mixed $module): array
    {
        $rules = ['module' => ['required', 'string', Rule::in(array_keys(self::MODULES))]];
        foreach (is_string($module) ? (self::MODULES[$module] ?? []) : [] as $key) {
            $rules[$key] = match ($key) {
                'media' => self::mediaRules('image'),
                'video' => self::mediaRules('video'),
                default => self::FIELDS[$key][2],
            };
            if (isset(self::FIELDS[$key][3])) {
                $rules[$key.'.*'] = self::FIELDS[$key][3];
            }
        }

        return $rules;
    }
}
