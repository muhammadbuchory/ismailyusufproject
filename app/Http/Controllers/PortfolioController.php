<?php

namespace App\Http\Controllers;

use App\Contracts\AcademicContentRepository;
use App\Data\DatabaseAcademicContentRepository;
use App\Services\ContactCaptcha;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

final class PortfolioController extends Controller
{
    public function __construct(private AcademicContentRepository $content, private DatabaseAcademicContentRepository $settings) {}

    public function show(Request $request, string $section = 'home', ?string $id = null): Response
    {
        $catalog = $this->content->catalog();
        $props = ['section' => $section, 'profile' => $this->content->profile(), 'catalog' => $catalog, 'statistics' => $this->content->statistics()];
        if (in_array($section, ['home', 'voices'], true)) {
            $props['testimonialCaptcha'] = [
                'required' => ContactCaptcha::required(),
                'siteKey' => ContactCaptcha::siteKey(),
                'question' => ContactCaptcha::question($request, 'testimonial_challenge'),
            ];
        }
        if ($section === 'contact') {
            $props['contactCaptcha'] = ['required' => ContactCaptcha::required(), 'siteKey' => ContactCaptcha::siteKey(), 'question' => ContactCaptcha::question($request)];
            $props['contactSent'] = $request->session()->get('contact_sent', false);
        } elseif (in_array($section, ['home', 'profile'], true)) {
            foreach (['research', 'publications', 'education', 'news', 'awards'] as $module) {
                $props[$module] = $this->content->records($module);
            }
            $props['voices'] = $this->content->voices();
        } elseif ($section === 'cv') {
            $mode = $request->query('mode', 'public');
            abort_unless(in_array($mode, ['public', 'extended', 'private'], true), 404);
            $props['cvModes'] = $this->settings->setting('cv_modes', ['extended', 'private']);
            if ($mode !== 'public') {
                Inertia::encryptHistory();
                abort_unless(in_array($mode, $props['cvModes'], true), 404);
                abort_unless(DB::table('cv_credentials')->where('id', $request->session()->get('cv_access.'.$mode))
                    ->where('mode', $mode)->whereNull('revoked_at')->where('expires_at', '>', now())->exists(), 403);
            }
            $props['cvMode'] = $mode;
            $props['cvSections'] = $this->content->cv($mode);
        } elseif ($section === 'voices') {
            $props['voices'] = $this->content->voices();
        } elseif (! in_array($section, ['statistics', 'contact'], true)) {
            $records = $this->content->records($section);
            if ($id !== null) {
                $records = array_values(array_filter($records, fn ($r) => $r['id'] === $id));
                abort_if($records === [], 404);
                $props['detail'] = true;
            }
            $props['records'] = $records;
            $props['directoryPageSize'] = $this->settings->setting('display')['directoryPageSize'] ?? 3;
        }

        return Inertia::render('Portfolio', $props);
    }
}
