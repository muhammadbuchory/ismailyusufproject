<?php

namespace App\Http\Controllers;

use App\Auth\WorkspaceAccess;
use App\Data\AcademicModules;
use App\Data\DatabaseAcademicContentRepository;
use App\Data\NewsContent;
use App\Models\User;
use App\Services\ContactCaptcha;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Throwable;

final class WorkspaceController extends Controller
{
    private const VOICE_FIELDS = [
        'name' => 'required|string|max:150',
        'position' => 'nullable|string|max:150',
        'institution' => 'nullable|string|max:200',
        'quote' => 'required|string|max:2000',
    ];

    public function __construct(private DatabaseAcademicContentRepository $content) {}

    public function index(Request $request, string $panel = 'overview')
    {
        $user = $request->user();
        $access = WorkspaceAccess::from($request);
        if ($panel === 'testimonials-messages') {
            abort_unless(in_array('testimonials', $access->panels, true) || in_array('messages', $access->panels, true), 403);

            return redirect(in_array('testimonials', $access->panels, true) ? '/backend/testimonials' : '/backend/messages');
        }

        $catalog = $this->content->catalog();
        $selectedModule = $panel === 'news' ? 'news' : $request->query('module');
        if ($panel === 'overview' && $selectedModule !== null) {
            $panel = 'academic-modules';
        }
        abort_unless($selectedModule === null || (in_array($panel, ['academic-modules', 'news'], true) && is_string($selectedModule) && isset($catalog[$selectedModule])), 404);
        abort_unless(in_array($panel, ['overview', 'user-management', 'role-management', 'news', ...array_keys(WorkspaceAccess::PANELS)], true), 404);
        abort_unless(in_array($panel, $access->panels, true), 403);
        abort_unless($selectedModule === null || in_array($selectedModule, $access->modules, true), 403);

        if ($panel === 'academic-modules' && $selectedModule === 'news') {
            return redirect('/backend/news');
        }

        $catalog = array_intersect_key($catalog, array_flip($access->modules));
        $submissions = $access->seesSubmissions() ? DB::table('submissions')->join('users', 'users.id', '=', 'submissions.user_id')
            ->select('submissions.*', 'users.name as submitter')
            ->whereIn('submissions.module', $access->modules)
            ->when(! $access->administrator, fn ($query) => $query->where(function ($query) use ($user, $access) {
                $query->where('submissions.user_id', $user->id);
                if ($access->seesTeam()) {
                    $query->orWhere('submissions.status', '<>', 'Draft');
                }
            }))
            ->orderByDesc('submissions.created_at')->get()->map(function ($row) use ($user, $access) {
                $hasEvidence = $row->evidence_path && ($row->status !== 'Draft' || Storage::disk('local')->exists($row->evidence_path));

                $data = json_decode($row->data, true, flags: JSON_THROW_ON_ERROR);
                if ($row->module === 'news' && isset($data['content'])) {
                    $data['content'] = NewsContent::clean($data['content']);
                }

                return $data + [
                    'id' => $row->id, 'module' => $row->module, 'status' => $row->status,
                    'submittedBy' => $row->submitter, 'owned' => $row->user_id === $user->id,
                    'submittedDate' => substr($row->created_at, 0, 10), 'feedback' => $row->feedback,
                    'hasEvidence' => (bool) $hasEvidence,
                    'evidence' => $hasEvidence && ($row->user_id === $user->id || $access->allows('evidence.download')) ? ['name' => $row->evidence_name, 'size' => $row->evidence_size] : null,
                ];
            }) : [];

        Inertia::encryptHistory();

        return Inertia::render('Portfolio', [
            'section' => 'dashboard', 'profile' => $this->content->profile(),
            'catalog' => $catalog, 'statistics' => in_array('academic-statistics', $access->panels, true)
                ? $this->content->statistics($access->modules) : [],
            'workspace' => [
                'user' => $user->only(['id', 'name', 'role']),
                'submissions' => $submissions,
                'moduleFields' => array_intersect_key(AcademicModules::forms(), $catalog),
                'allowedPanels' => $access->panels,
                'allowedActions' => $access->actions,
                'roleOptions' => $access->administrator ? $this->roleNames() : [],
                'roleSettings' => $panel === 'role-management' ? [
                    'panels' => WorkspaceAccess::PANELS,
                    'actions' => array_map(fn ($action) => $action[0], WorkspaceAccess::ACTIONS),
                    'roles' => DB::table('workspace_roles')->orderBy('name')->get()->map(fn ($role) => [
                        'id' => $role->id, 'name' => $role->name,
                        'permissions' => WorkspaceAccess::decodePermissions($role->permissions),
                    ]),
                ] : null,
                'selectedModule' => $selectedModule,
                'panel' => $panel,
                'media' => DB::table('portfolio_media')->latest('created_at')->get(['id', 'kind', 'label', 'bytes']),
                'uploadedMediaId' => $request->session()->get('uploaded_media_id'),
                'published' => array_intersect($access->panels, ['academic-modules', 'published-content', 'data-ordering']) ? DB::table('academic_records')->whereIn('module', $access->modules)
                    ->when(! $access->administrator && ! in_array('published-content', $access->panels, true), fn ($query) => $query->where('visibility', 'public'))
                    ->orderBy('module')->orderBy('position')->orderBy('id')
                    ->get()->map(fn ($row) => DatabaseAcademicContentRepository::project($row) + ['key' => $row->id, 'module' => $row->module]) : [],
                'messages' => in_array('messages', $access->panels, true) ? DB::table('contact_messages')->latest('id')->get() : [],
                'users' => $user->isAdmin() ? User::query()->orderBy('name')->get(['id', 'name', 'username', 'email', 'role']) : [],
                'credentials' => in_array('credential-code', $access->panels, true) ? DB::table('cv_credentials')->latest('id')->get(['id', 'mode', 'expires_at', 'revoked_at'])
                    ->map(fn ($code) => (array) $code + ['expired' => Carbon::parse($code->expires_at)->isPast()]) : [],
                'issuedCode' => $access->allows('cv.credentials') ? $request->session()->get('issued_code') : null,
                'cvModes' => $this->content->setting('cv_modes', ['extended', 'private']),
                'voices' => in_array('testimonials', $access->panels, true) ? $this->content->allVoices() : [],
                'directoryPageSize' => $this->content->setting('display')['directoryPageSize'] ?? 3,
            ],
        ]);
    }

    public function save(Request $request, ?string $id = null)
    {
        $input = $this->validateRecord($request);
        WorkspaceAccess::from($request)->authorize($id ? 'draft.edit' : 'draft.create', $input['module']);
        $file = $request->file('evidence');
        $path = $file?->store('evidence', 'local');
        if ($file && ! $path) {
            throw ValidationException::withMessages(['evidence' => 'The evidence could not be stored.']);
        }
        $data = array_filter(array_diff_key($input, array_flip(['module', 'evidence'])), fn ($value) => $value !== null);
        try {
            $previous = DB::transaction(function () use ($request, $id, $file, $path, $data, $input) {
                $row = $id ? $this->draft($request, $id, true) : null;
                if ($row) {
                    WorkspaceAccess::from($request)->authorize('draft.edit', $row->module);
                    abort_unless($row->status === 'Draft' && $row->user_id === $request->user()->id, 403);
                    abort_if($row->academic_record_id && $row->module !== $input['module'], 422);
                }
                $values = [
                    'module' => $input['module'], 'data' => json_encode($data, JSON_THROW_ON_ERROR),
                    'updated_at' => now(),
                ];
                if ($file) {
                    $values += ['evidence_path' => $path, 'evidence_name' => Str::limit(basename($file->getClientOriginalName()), 240, ''), 'evidence_size' => $file->getSize()];
                }
                if ($row) {
                    DB::table('submissions')->where('id', $id)->update($values);
                } else {
                    $id = (string) Str::uuid();
                    DB::table('submissions')->insert($values + [
                        'id' => $id, 'user_id' => $request->user()->id, 'status' => 'Draft', 'created_at' => now(),
                    ]);
                    $this->event($request, $id, 'Draft');
                }

                return $path ? $row?->evidence_path : null;
            }, 3);
        } catch (Throwable $error) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }
            throw $error;
        }
        if ($previous) {
            Storage::disk('local')->delete($previous);
        }

        return back(303);
    }

    private function validateRecord(Request $request): array
    {
        $rules = AcademicModules::rules($request->input('module'));
        if ($request->filled('start') && is_string($rules['end'] ?? null)) {
            $rules['end'] .= '|after_or_equal:start';
        }

        $hasNewsContent = $request->input('module') === 'news' && $request->has('content');
        $rules += $hasNewsContent
            ? ['content' => 'required|string|max:60000']
            : ['summary' => 'required|string|min:10|max:6000'];

        $data = $request->validate($rules + [
            'title' => 'required|string|min:3|max:255',
            'category' => 'required|string|max:100',
            'year' => 'required|integer|between:1900,2100',
            'visibility' => 'required|in:public,extended,private',
            'evidence' => 'nullable|file|mimes:pdf,png,jpg,jpeg,docx|max:10240',
        ]);

        if ($hasNewsContent) {
            $data['content'] = NewsContent::clean($data['content']);
            $text = NewsContent::text($data['content']);
            if (mb_strlen($text) < 10) {
                throw ValidationException::withMessages(['content' => 'Enter at least 10 characters of article content.']);
            }

            $data['summary'] = Str::limit($text, 240);
        }

        return $data;
    }

    public function updateModule(Request $request, string $module)
    {
        WorkspaceAccess::from($request)->authorize('module.edit', $module);
        abort_unless(isset($this->content->catalog()[$module]), 404);
        $data = $request->validate(['title' => 'required|string|max:150', 'subtitle' => 'nullable|string|max:255']);
        DB::table('academic_modules')->where('slug', $module)->update([
            'title' => $data['title'], 'subtitle' => $data['subtitle'] ?? '',
        ]);

        return back(303);
    }

    private function draft(Request $request, string $id, bool $lock = false): object
    {
        $row = DB::table('submissions')->where('id', $id)->when($lock, fn ($query) => $query->lockForUpdate())->first();
        abort_unless($row, 404);
        $access = WorkspaceAccess::from($request);
        abort_unless($access->seesSubmissions() && in_array($row->module, $access->modules, true) && ($row->user_id === $request->user()->id
            || $access->administrator || ($row->status !== 'Draft' && $access->seesTeam())), 403);

        return $row;
    }

    public function discard(Request $request, string $id)
    {
        $path = DB::transaction(function () use ($request, $id) {
            $row = $this->draft($request, $id, true);
            WorkspaceAccess::from($request)->authorize('draft.discard', $row->module);
            abort_unless($row->status === 'Draft' && $row->user_id === $request->user()->id, 403);
            DB::table('submissions')->where('id', $id)->delete();

            return $row->evidence_path;
        }, 3);
        if ($path) {
            Storage::disk('local')->delete($path);
        }

        return back(303);
    }

    public function transition(Request $request, string $id)
    {
        $data = $request->validate(['status' => 'required|in:Pending Review,Approved,Rejected,Cancelled', 'feedback' => 'nullable|required_if:status,Rejected|string|max:2000']);
        DB::transaction(function () use ($request, $id, $data) {
            $row = $this->draft($request, $id, true);
            $status = $data['status'];
            $action = match ($status) {
                'Pending Review' => 'submission.submit',
                'Approved' => 'submission.approve',
                'Rejected' => 'submission.reject',
                'Cancelled' => 'submission.cancel',
            };
            $access = WorkspaceAccess::from($request);
            $access->authorize($action, $row->module);
            if ($status === 'Pending Review') {
                abort_unless($row->user_id === $request->user()->id && $row->status === 'Draft', 403);
                if ($row->module !== 'news' && (! $row->evidence_path || ! Storage::disk('local')->exists($row->evidence_path))) {
                    throw ValidationException::withMessages(['evidence' => 'Attach evidence before submitting this draft.']);
                }
            } else {
                abort_unless($row->status === 'Pending Review', 409);
                if ($status === 'Approved') {
                    $this->publish($row);
                }
            }
            DB::table('submissions')->where('id', $id)->update([
                'status' => $status === 'Cancelled' ? 'Draft' : $status, 'feedback' => $data['feedback'] ?? null, 'updated_at' => now(),
            ]);
            $this->event($request, $id, $status, $data['feedback'] ?? null);
        }, 3);

        return back(303);
    }

    private function publish(object $row): void
    {
        $data = json_decode($row->data, true, flags: JSON_THROW_ON_ERROR);
        $data['year'] = (int) $data['year'];
        if (isset($data['credits'])) {
            $data['credits'] = (int) $data['credits'];
        }
        if (isset($data['statusLabel'])) {
            $data['status'] = $data['statusLabel'];
        }
        unset($data['statusLabel']);
        $values = ['visibility' => $data['visibility'], 'data' => json_encode($data, JSON_THROW_ON_ERROR), 'updated_at' => now()];
        if ($row->academic_record_id) {
            DB::table('academic_records')->where('id', $row->academic_record_id)->update($values);

            return;
        }
        $id = DB::table('academic_records')->insertGetId($values + [
            'module' => $row->module,
            'slug' => Str::slug(Str::limit($data['title'], 85, '')).'-'.substr($row->id, 0, 12),
            'position' => 0, 'created_at' => now(),
        ]);
        DB::table('submissions')->where('id', $row->id)->update(['academic_record_id' => $id]);
    }

    private function event(Request $request, string $id, string $status, ?string $feedback = null): void
    {
        DB::table('submission_events')->insert([
            'submission_id' => $id, 'user_id' => $request->user()->id,
            'status' => $status, 'feedback' => $feedback, 'created_at' => now(),
        ]);
    }

    public function evidence(Request $request, string $id)
    {
        $row = $this->draft($request, $id);
        WorkspaceAccess::from($request)->authorize('evidence.download', $row->module);
        abort_unless($row->evidence_path && Storage::disk('local')->exists($row->evidence_path), 404);

        return Storage::disk('local')->download($row->evidence_path, $row->evidence_name, ['X-Content-Type-Options' => 'nosniff']);
    }

    public function revise(Request $request, int $id)
    {
        WorkspaceAccess::from($request)->authorize('record.revise');
        DB::transaction(function () use ($request, $id) {
            $record = DB::table('academic_records')->where('id', $id)->lockForUpdate()->first();
            abort_unless($record, 404);
            $access = WorkspaceAccess::from($request);
            $access->authorize('record.revise', $record->module);
            abort_unless($record->visibility === 'public' || in_array('published-content', $access->panels, true), 403);
            $existing = DB::table('submissions')->where('academic_record_id', $id)
                ->whereIn('status', ['Draft', 'Pending Review'])->exists();
            if ($existing) {
                throw ValidationException::withMessages(['record' => 'A revision is already in progress.']);
            }
            $data = DatabaseAcademicContentRepository::project($record);
            $data['statusLabel'] = $data['status'] ?? null;
            unset($data['id'], $data['status']);
            $draftId = (string) Str::uuid();
            DB::table('submissions')->insert([
                'id' => $draftId, 'user_id' => $request->user()->id, 'academic_record_id' => $id,
                'module' => $record->module, 'status' => 'Draft', 'data' => json_encode($data, JSON_THROW_ON_ERROR),
                'created_at' => now(), 'updated_at' => now(),
            ]);
            $this->event($request, $draftId, 'Draft');
        }, 3);

        return back(303);
    }

    public function order(Request $request, int $id)
    {
        WorkspaceAccess::from($request)->authorize('record.order');
        $input = $request->validate(['direction' => 'required|integer|in:-1,1']);
        DB::transaction(function () use ($request, $id, $input) {
            $record = DB::table('academic_records')->where('id', $id)->first();
            abort_unless($record, 404);
            $access = WorkspaceAccess::from($request);
            $access->authorize('record.order', $record->module);
            $canSeeRestricted = in_array('published-content', $access->panels, true);
            abort_unless($record->visibility === 'public' || $canSeeRestricted, 403);
            $records = DB::table('academic_records')->where('module', $record->module)
                ->when(! $canSeeRestricted, fn ($query) => $query->where('visibility', 'public'))
                ->orderBy('position')->orderBy('id')->lockForUpdate()->pluck('id')->all();
            $index = array_search($id, $records, true);
            abort_if($index === false, 404);
            $target = $index + (int) $input['direction'];
            if (! isset($records[$target])) {
                return;
            }
            [$records[$index], $records[$target]] = [$records[$target], $records[$index]];
            foreach ($records as $position => $key) {
                DB::table('academic_records')->where('id', $key)->update(['position' => $position]);
            }
        }, 3);

        return back(303);
    }

    public function unpublish(Request $request, int $id)
    {
        WorkspaceAccess::from($request)->authorize('record.unpublish');
        DB::transaction(function () use ($request, $id) {
            $record = DB::table('academic_records')->where('id', $id)->lockForUpdate()->first();
            abort_unless($record, 404);
            $access = WorkspaceAccess::from($request);
            $access->authorize('record.unpublish', $record->module);
            abort_unless($record->visibility === 'public' || in_array('published-content', $access->panels, true), 403);
            if (DB::table('submissions')->where('academic_record_id', $id)->whereIn('status', ['Draft', 'Pending Review'])->exists()) {
                throw ValidationException::withMessages(['record' => 'Resolve the open revision before removing this record.']);
            }
            DB::table('academic_records')->where('id', $id)->delete();
        }, 3);

        return back(303);
    }

    public function profile(Request $request)
    {
        WorkspaceAccess::from($request)->authorize('profile.edit');
        $data = $request->validate([
            'name' => 'required|string|max:255', 'brandName' => 'required|string|max:255',
            'initials' => 'required|string|max:12', 'role' => 'nullable|string|max:255',
            'institution' => 'nullable|string|max:255', 'country' => 'nullable|string|max:120',
            'email' => 'nullable|email|max:255', 'office' => 'nullable|string|max:255',
            'statement' => 'nullable|string|max:2000', 'bio' => 'nullable|string|max:10000',
            'notice' => 'nullable|string|max:2000',
            'portrait' => AcademicModules::mediaRules('image'),
            'interests' => 'present|array|max:30', 'interests.*' => 'required|string|max:120',
            'socials' => 'present|array|max:15', 'socials.*' => 'required|string|max:150',
            'socialLinks' => 'sometimes|array:googleScholar,scopus,researchGate,linkedIn',
            'socialLinks.*' => 'nullable|url:http,https|max:1000',
        ]);
        if (isset($data['socialLinks'])) {
            $data['socialLinks'] = array_filter($data['socialLinks'], fn ($url) => $url !== null);
        }
        $data = array_map(fn ($value) => $value ?? '', $data + $this->content->profile());
        $this->saveSetting('profile', $data);

        return back(303);
    }

    public function views(Request $request)
    {
        WorkspaceAccess::from($request)->authorize('cv.configure');
        $data = $request->validate(['modes' => 'present|array|max:2', 'modes.*' => 'distinct|in:extended,private']);
        $this->saveSetting('cv_modes', $data['modes']);

        return back(303);
    }

    public function submitVoice(Request $request)
    {
        $data = $request->validate([
            ...self::VOICE_FIELDS,
            'position' => 'required|string|max:150',
            'institution' => 'required|string|max:200',
        ]);
        $verification = $request->validate(['captcha' => 'nullable|string|max:4096']);
        ContactCaptcha::verify($request, $verification['captcha'] ?? null, 'testimonial_challenge');
        $this->updateVoices(fn (array $voices) => [...$voices, [
            'id' => (string) Str::uuid(),
            'name' => $data['name'],
            'position' => $data['position'] ?? '',
            'institution' => $data['institution'] ?? '',
            'quote' => $data['quote'],
            'status' => 'unpublished',
        ]]);

        return back(303, [], '/voices');
    }

    public function saveVoice(Request $request)
    {
        WorkspaceAccess::from($request)->authorize('voice.manage');
        $data = $request->validate([
            'id' => ['nullable', 'string', 'max:120', 'regex:/^[a-zA-Z0-9_-]+$/'],
            ...self::VOICE_FIELDS,
            'status' => 'sometimes|required|in:published,unpublished',
        ]);
        $this->updateVoices(function (array $voices) use ($data) {
            $voice = [
                'id' => $data['id'] ?? (string) Str::uuid(), 'name' => $data['name'],
                'position' => $data['position'] ?? '', 'institution' => $data['institution'] ?? '', 'quote' => $data['quote'],
            ];
            if (isset($data['id'])) {
                $index = array_search($data['id'], array_column($voices, 'id'), true);
                abort_if($index === false, 404);
                $voices[$index] = $voice + ['status' => $data['status'] ?? $voices[$index]['status'] ?? 'published'];
            } else {
                $voices[] = $voice + ['status' => $data['status'] ?? 'published'];
            }

            return $voices;
        });

        return back(303);
    }

    public function updateVoiceStatus(Request $request, string $id)
    {
        WorkspaceAccess::from($request)->authorize('voice.manage');
        $data = $request->validate(['status' => 'required|in:published,unpublished']);
        $this->updateVoices(function (array $voices) use ($id, $data) {
            $index = array_search($id, array_column($voices, 'id'), true);
            abort_if($index === false, 404);
            $voices[$index]['status'] = $data['status'];

            return $voices;
        });

        return back(303);
    }

    public function deleteVoice(Request $request, string $id)
    {
        WorkspaceAccess::from($request)->authorize('voice.manage');
        $this->updateVoices(fn (array $voices) => array_values(array_filter($voices, fn ($voice) => $voice['id'] !== $id)));

        return back(303);
    }

    private function updateVoices(callable $update): void
    {
        DB::transaction(function () use ($update) {
            DB::table('portfolio_settings')->insertOrIgnore(['key' => 'voices', 'value' => '[]']);
            $value = DB::table('portfolio_settings')->where('key', 'voices')->lockForUpdate()->value('value');
            $this->saveSetting('voices', $update(json_decode($value, true, flags: JSON_THROW_ON_ERROR)));
        }, 3);
    }

    public function preferences(Request $request)
    {
        WorkspaceAccess::from($request)->authorize('display.configure');
        $input = $request->validate(['directoryPageSize' => 'required|integer|in:3,6,9,12']);
        $this->saveSetting('display', ['directoryPageSize' => (int) $input['directoryPageSize']]);

        return back(303);
    }

    private function saveSetting(string $key, array $value): void
    {
        DB::table('portfolio_settings')->upsert([['key' => $key, 'value' => json_encode($value, JSON_THROW_ON_ERROR)]], ['key'], ['value']);
    }

    public function read(Request $request, int $id)
    {
        WorkspaceAccess::from($request)->authorize('message.manage');
        $input = $request->validate(['read' => 'sometimes|boolean']);
        DB::table('contact_messages')->where('id', $id)->update(['read_at' => ($input['read'] ?? true) ? now() : null]);

        return back(303);
    }

    public function createUser(Request $request)
    {
        $this->admin($request);
        if (is_string($request->input('email'))) {
            $request->merge(['email' => strtolower($request->input('email'))]);
        }
        if (is_string($request->input('username'))) {
            $request->merge(['username' => strtolower($request->input('username'))]);
        }
        $data = $request->validate([
            'name' => 'required|string|max:255', 'email' => 'required|email|max:255|unique:users,email',
            'username' => User::USERNAME_RULE,
            'role' => ['required', Rule::in($this->roleNames())], 'password' => 'required|string|min:8|max:72|confirmed',
        ]);
        User::create($data);

        return back(303);
    }

    public function updateUser(Request $request, int $id)
    {
        $this->admin($request);
        $user = User::query()->findOrFail($id);
        foreach (['email', 'username'] as $field) {
            if (is_string($request->input($field))) {
                $request->merge([$field => strtolower($request->input($field))]);
            }
        }
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->ignore($user)],
            'username' => [...explode('|', User::USERNAME_FORMAT), Rule::unique('users')->ignore($user)],
            'role' => ['required', Rule::in($id === $request->user()->id ? ['Administrator'] : $this->roleNames())],
        ]);
        $user->update($data);

        return back(303);
    }

    public function resetPassword(Request $request, int $id)
    {
        $this->admin($request);
        $data = $request->validate(['password' => 'required|string|min:8|max:72|confirmed']);
        DB::transaction(function () use ($id, $data) {
            User::query()->findOrFail($id)->update($data);
            DB::table('sessions')->where('user_id', $id)->delete();
        });

        if ($request->user()->id === $id) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            Inertia::clearHistory();

            return to_route('login');
        }

        return back(303);
    }

    public function issue(Request $request)
    {
        WorkspaceAccess::from($request)->authorize('cv.credentials');
        $data = $request->validate(['mode' => 'required|in:extended,private', 'hours' => 'required|integer|between:1,168']);
        $code = Str::random(40);
        DB::table('cv_credentials')->insert([
            'digest' => hash('sha256', $code), 'mode' => $data['mode'],
            'expires_at' => now()->addHours((int) $data['hours']), 'user_id' => $request->user()->id,
        ]);

        return back(303)->with('issued_code', $code);
    }

    public function revoke(Request $request, int $id)
    {
        WorkspaceAccess::from($request)->authorize('cv.credentials');
        DB::table('cv_credentials')->where('id', $id)->whereNull('revoked_at')->update(['revoked_at' => now()]);

        return back(303);
    }

    private function roleNames(): array
    {
        return ['Administrator', ...DB::table('workspace_roles')->orderBy('name')->pluck('name')->all()];
    }

    private function admin(Request $request): void
    {
        abort_unless($request->user()->isAdmin(), 403);
    }
}
