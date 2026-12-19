<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

it('assigns scoped reviewer permissions and enforces changes on the next request', function () {
    $this->withoutVite();
    $admin = User::create(['name' => 'Admin', 'username' => 'role-admin', 'email' => 'role-admin@example.test', 'role' => 'Administrator', 'password' => 'isolated-test-password']);
    $author = User::create(['name' => 'Author', 'username' => 'role-author', 'email' => 'role-author@example.test', 'role' => 'Staff', 'password' => 'isolated-test-password']);

    $permissions = [
        'panels' => ['academic-modules', 'pending-verification'],
        'modules' => ['news'],
        'actions' => ['submission.approve', 'submission.cancel', 'profile.edit'],
    ];
    $this->actingAs($author)->post('/workspace/roles', ['name' => 'News Reviewer'] + $permissions)->assertForbidden();
    $this->actingAs($admin)->post('/workspace/roles', ['name' => 'administrator'] + $permissions)->assertSessionHasErrors('name');
    $this->post('/workspace/roles', ['name' => 'News Reviewer'] + $permissions)->assertRedirect();
    $role = DB::table('workspace_roles')->where('name', 'News Reviewer')->sole();
    $this->post('/workspace/users', [
        'name' => 'Reviewer', 'username' => 'news-reviewer', 'email' => 'news-reviewer@example.test',
        'role' => 'News Reviewer', 'password' => 'Staff123', 'password_confirmation' => 'Staff123',
    ])->assertRedirect();
    $reviewer = User::where('username', 'news-reviewer')->sole();

    $base = ['category' => 'Event', 'year' => 2026, 'summary' => 'A published sample for verifying custom role permissions.', 'visibility' => 'public'];
    $this->actingAs($author)->post('/workspace/drafts', ['module' => 'news', 'title' => 'Scoped news'] + $base)->assertRedirect();
    $this->post('/workspace/drafts', ['module' => 'research', 'title' => 'Unrelated research'] + $base)->assertRedirect();
    $news = DB::table('submissions')->where('module', 'news')->sole();
    $research = DB::table('submissions')->where('module', 'research')->sole();
    $newsPath = '/workspace/drafts/'.$news->id.'/transition';
    $this->post($newsPath, ['status' => 'Pending Review'])->assertRedirect();
    DB::table('submissions')->where('id', $research->id)->update(['status' => 'Pending Review']);

    $this->actingAs($reviewer)->get('/backend/pending-verification')->assertInertia(fn (Assert $page) => $page
        ->where('workspace.allowedPanels', ['overview', 'academic-modules', 'pending-verification', 'news'])
        ->where('workspace.submissions.0.module', 'news')
        ->has('workspace.submissions', 1)
        ->has('catalog', 1));
    $this->get('/backend/news')->assertOk();
    $this->get('/backend/academic-modules?module=news')->assertRedirect('/backend/news');
    $this->get('/backend/academic-modules?module=research')->assertForbidden();
    $this->get('/backend/media-library')->assertForbidden();
    $this->get('/backend/role-management')->assertForbidden();
    $this->post('/workspace/profile')->assertForbidden();
    $this->post('/workspace/users')->assertForbidden();
    $this->post('/workspace/drafts', ['module' => 'news', 'title' => 'Forbidden news'] + $base)->assertForbidden();
    $this->post('/workspace/drafts/'.$research->id.'/transition', ['status' => 'Approved'])->assertForbidden();
    $this->post($newsPath, ['status' => 'Rejected', 'feedback' => 'Not permitted'])->assertForbidden();
    $this->post($newsPath, ['status' => 'Cancelled'])->assertRedirect();
    $this->assertDatabaseHas('submissions', ['id' => $news->id, 'status' => 'Draft', 'user_id' => $author->id]);
    $this->assertDatabaseHas('submission_events', ['submission_id' => $news->id, 'status' => 'Cancelled', 'user_id' => $reviewer->id]);
    $this->actingAs($author)->post($newsPath, ['status' => 'Pending Review'])->assertRedirect();
    $this->actingAs($reviewer)->post($newsPath, ['status' => 'Approved'])->assertRedirect();
    $this->assertDatabaseHas('academic_records', ['module' => 'news', 'visibility' => 'public']);

    $this->actingAs($admin)->post('/workspace/roles/'.$role->id, [
        'panels' => ['academic-modules'], 'modules' => [], 'actions' => [],
    ])->assertRedirect();
    $this->actingAs($reviewer)->get('/backend/pending-verification')->assertForbidden();
    $this->get('/backend/academic-modules?module=news')->assertForbidden();
    $this->get('/backend/news')->assertForbidden();
    $this->get('/backend')->assertInertia(fn (Assert $page) => $page->has('workspace.submissions', 0));
});
