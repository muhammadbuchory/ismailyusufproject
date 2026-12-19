<?php

namespace App\Auth;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class WorkspaceAccess
{
    public const PANELS = [
        'academic-profile' => 'Academic Profile', 'academic-modules' => 'Academic Modules',
        'academic-statistics' => 'Academic Statistics', 'content-submission' => 'Content Submission',
        'submission-review' => 'Submission Review', 'pending-verification' => 'Pending Verification',
        'approved-records' => 'Approved Records', 'rejected-records' => 'Rejected Records',
        'document-evidence' => 'Document Evidence', 'published-content' => 'Published Content',
        'data-ordering' => 'Data Ordering', 'cv-visibility' => 'CV Visibility',
        'credential-code' => 'Credential Code', 'testimonials' => 'Testimonials', 'messages' => 'Messages',
        'media-library' => 'Media Library', 'interface-settings' => 'Interface Settings',
    ];

    private const WORKFLOW = ['academic-modules', 'content-submission', 'submission-review', 'pending-verification', 'approved-records', 'rejected-records', 'document-evidence'];

    private const REVIEW = ['academic-modules', 'submission-review', 'pending-verification'];

    public const ACTIONS = [
        'draft.create' => ['Create drafts', self::WORKFLOW],
        'draft.edit' => ['Edit own drafts', self::WORKFLOW],
        'draft.discard' => ['Discard own drafts', self::WORKFLOW],
        'submission.submit' => ['Submit own drafts', self::WORKFLOW],
        'submission.cancel' => ['Return pending submissions to draft', self::WORKFLOW],
        'submission.team' => ['View submissions from other users', self::WORKFLOW],
        'submission.approve' => ['Approve and publish submissions', self::REVIEW],
        'submission.reject' => ['Reject submissions', self::REVIEW],
        'evidence.download' => ['Download supporting evidence', self::WORKFLOW],
        'module.edit' => ['Edit module title and description', ['academic-modules']],
        'record.revise' => ['Create published record revisions', ['academic-modules', 'published-content']],
        'record.order' => ['Reorder published records', ['data-ordering']],
        'record.unpublish' => ['Unpublish records', ['academic-modules', 'published-content']],
        'profile.edit' => ['Edit the public profile', ['academic-profile']],
        'media.upload' => ['Upload to the public media library', ['media-library', 'academic-profile', 'academic-modules', 'content-submission']],
        'cv.configure' => ['Configure CV visibility', ['cv-visibility']],
        'cv.credentials' => ['Issue and revoke CV access codes', ['credential-code']],
        'voice.manage' => ['Manage testimonials', ['testimonials']],
        'message.manage' => ['Mark messages read or unread', ['messages']],
        'display.configure' => ['Change public directory page size', ['interface-settings']],
    ];

    public const STAFF_PANELS = [
        'academic-profile', 'academic-modules', 'academic-statistics', 'content-submission', 'submission-review',
        'pending-verification', 'approved-records', 'rejected-records', 'document-evidence', 'interface-settings',
    ];

    public const STAFF_ACTIONS = ['draft.create', 'draft.edit', 'draft.discard', 'submission.submit', 'evidence.download'];

    public function __construct(
        public readonly bool $administrator,
        public readonly array $panels,
        public readonly array $modules,
        public readonly array $actions,
    ) {}

    public static function from(Request $request): self
    {
        if (! $request->attributes->has(self::class)) {
            $request->attributes->set(self::class, self::for($request->user()));
        }

        return $request->attributes->get(self::class);
    }

    private static function for(User $user): self
    {
        $modules = DB::table('academic_modules')->pluck('slug')->all();
        if ($user->isAdmin()) {
            return new self(true, ['overview', 'user-management', 'role-management', 'news', ...array_keys(self::PANELS)], $modules, array_keys(self::ACTIONS));
        }
        $role = DB::table('workspace_roles')->where('name', $user->role)->value('permissions');
        $permissions = $role ? self::decodePermissions($role) : [];
        $panels = array_values(array_intersect(array_keys(self::PANELS), $permissions['panels'] ?? []));
        $actions = array_values(array_filter($permissions['actions'] ?? [], fn ($action) => isset(self::ACTIONS[$action])
            && array_intersect(self::ACTIONS[$action][1], $panels)));

        $assigned = array_values(array_intersect($modules, $permissions['modules'] ?? []));
        if (in_array('academic-modules', $panels, true) && in_array('news', $assigned, true)) {
            $panels[] = 'news';
        }

        return new self(false, ['overview', ...$panels], $assigned, $actions);
    }

    public static function decodePermissions(string $stored): array
    {
        $permissions = json_decode($stored, true, flags: JSON_THROW_ON_ERROR);
        $panels = $permissions['panels'] ?? [];
        if (in_array('testimonials-messages', $panels, true)) {
            $permissions['panels'] = array_values(array_unique([
                ...array_diff($panels, ['testimonials-messages']), 'testimonials', 'messages',
            ]));
        }

        return $permissions;
    }

    public function allows(string $action, ?string $module = null): bool
    {
        return in_array($action, $this->actions, true) && ($module === null || in_array($module, $this->modules, true));
    }

    public function authorize(string $action, ?string $module = null): void
    {
        abort_unless($this->allows($action, $module), 403);
    }

    public function seesSubmissions(): bool
    {
        return (bool) array_intersect($this->panels, self::WORKFLOW);
    }

    public function seesTeam(): bool
    {
        return $this->administrator || $this->allows('submission.team') || $this->allows('submission.approve') || $this->allows('submission.reject');
    }
}
