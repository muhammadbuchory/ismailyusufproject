<?php

use App\Data\DatabaseAcademicContentRepository;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withoutVite());

function workspaceAccount(string $role): User
{
    return User::create([
        'name' => $role, 'username' => strtolower($role), 'email' => strtolower($role).'@example.test',
        'role' => $role, 'password' => 'workspace-test-password',
    ]);
}

it('serves a filtered module index and publishes catalog changes to the directory', function () {
    $admin = workspaceAccount('Administrator');
    $catalog = app(DatabaseAcademicContentRepository::class)->catalog();
    expect($catalog)->toHaveCount(18);
    $this->actingAs($admin)->get('/backend?module=certifications')
        ->assertInertia(fn (Assert $page) => $page
            ->where('workspace.selectedModule', 'certifications')
            ->has('workspace.moduleFields', 18));
    $this->get('/backend?module=unknown')->assertNotFound();
    $this->get('/backend/media-library')->assertInertia(fn (Assert $page) => $page->where('workspace.panel', 'media-library'));
    $this->get('/backend/unknown')->assertNotFound();
    $this->get('/backend/academic-statistics')->assertInertia(fn (Assert $page) => $page->where('workspace.panel', 'academic-statistics'));
    $this->get('/dashboard')->assertRedirect('/backend');
    $this->get('/dashboard/news?form=new-draft%3Anews')->assertRedirect('/backend/news?form=new-draft%3Anews');
    $this->post('/workspace/modules/certifications', [
        'title' => 'Verified credentials', 'subtitle' => 'Certificate register',
    ])->assertRedirect();
    $this->get('/certifications')->assertInertia(fn (Assert $page) => $page
        ->where('catalog.certifications.title', 'Verified credentials')
        ->where('catalog.certifications.subtitle', 'Certificate register'));
    $this->actingAs(workspaceAccount('Staff'))->get('/backend/media-library')->assertForbidden();
    $this->post('/workspace/modules/certifications', [
        'title' => 'Forbidden',
    ])->assertForbidden();
});

it('validates module-specific date and reference fields and publishes them to the public record', function () {
    Storage::fake('local');
    $admin = workspaceAccount('Administrator');
    $this->actingAs($admin);
    $data = [
        'module' => 'certifications', 'title' => 'A verified certificate', 'category' => 'Certificate',
        'summary' => 'A verified and sufficiently detailed certificate description for testing.',
        'year' => 2026, 'visibility' => 'public', 'institution' => 'Issuer organization',
        'date' => '2026-04-12', 'end' => '2027-04-12', 'reference' => 'CERT-009',
        'url' => 'https://example.org/certificate', 'authors' => 'Ignored unrelated field',
        'evidence' => UploadedFile::fake()->createWithContent('document.pdf', "%PDF-1.4\nSupporting document"),
    ];
    $this->post('/workspace/drafts', array_replace($data, ['url' => 'ftp://example.org']))->assertSessionHasErrors('url');
    $this->post('/workspace/drafts', $data)->assertRedirect();
    $draft = DB::table('submissions')->sole();
    $path = '/workspace/drafts/'.$draft->id.'/transition';
    $this->post($path, ['status' => 'Pending Review'])->assertRedirect();
    $this->post($path, ['status' => 'Approved'])->assertRedirect();
    $slug = DB::table('academic_records')->sole()->slug;
    $this->get('/certifications/'.$slug)->assertInertia(fn (Assert $page) => $page
        ->where('records.0.date', '2026-04-12')
        ->where('records.0.reference', 'CERT-009')
        ->where('records.0.url', 'https://example.org/certificate')
        ->missing('records.0.authors'));
});

it('uploads validated media and projects the chosen portrait from the database', function () {
    Storage::fake('local');
    $staff = workspaceAccount('Staff');
    $admin = workspaceAccount('Administrator');
    $this->actingAs($staff)->post('/workspace/media', ['label' => 'Forbidden'])->assertForbidden();
    $this->actingAs($admin)->post('/workspace/media', [
        'label' => 'A sample portrait',
        'file' => UploadedFile::fake()->createWithContent('portrait.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=')),
    ])->assertRedirect();
    $item = DB::table('portfolio_media')->sole();
    $path = '/portfolio-media/'.$item->id;
    Storage::disk('local')->assertExists($item->path);
    $this->get($path)->assertOk()->assertHeader('Content-Type', 'image/png');
    $this->post('/workspace/profile', [
        'name' => 'Portfolio user', 'brandName' => 'Portfolio', 'initials' => 'PU',
        'interests' => [], 'socials' => [], 'portrait' => $path,
    ])->assertRedirect();
    $this->get('/')->assertInertia(fn (Assert $page) => $page->where('profile.portrait', $path));
});

it('updates accounts, protects the active administrator role and marks messages unread', function () {
    $staff = workspaceAccount('Staff');
    $admin = workspaceAccount('Administrator');
    $this->actingAs($admin)->post('/workspace/users/'.$staff->id, [
        'name' => 'New Staff Name', 'email' => 'Staff.Edited@example.test',
        'username' => 'Staff.Edited', 'role' => 'Staff',
    ])->assertRedirect();
    $this->assertDatabaseHas('users', ['id' => $staff->id, 'username' => 'staff.edited', 'email' => 'staff.edited@example.test']);
    $this->post('/workspace/users/'.$admin->id, [
        'name' => $admin->name, 'email' => $admin->email, 'username' => $admin->username, 'role' => 'Staff',
    ])->assertSessionHasErrors('role');
    $id = DB::table('contact_messages')->insertGetId([
        'name' => 'Visitor', 'email' => 'visitor@example.test', 'subject' => 'Testing',
        'message' => 'This message has already been read.', 'read_at' => now(), 'created_at' => now(),
    ]);
    $this->post('/workspace/messages/'.$id.'/read', ['read' => false])->assertRedirect();
    $this->assertDatabaseHas('contact_messages', ['id' => $id, 'read_at' => null]);
});

it('loads labeled, repeatable local samples without overwriting persisted profile data', function () {
    Storage::fake('local');
    $admin = workspaceAccount('Administrator');
    DB::table('portfolio_settings')->insert(['key' => 'profile', 'value' => '{"name":"Existing author"}']);
    $this->artisan('portfolio:samples', ['operator' => $admin->username])->assertSuccessful();
    $this->artisan('portfolio:samples', ['operator' => $admin->username])->assertSuccessful();
    $this->assertDatabaseCount('academic_records', 20);
    $this->assertDatabaseCount('submissions', 3);
    $this->assertDatabaseCount('contact_messages', 1);
    expect(app(DatabaseAcademicContentRepository::class)->profile()['name'])->toBe('Existing author');
});

it('publishes a staff news submission after admin review without evidence', function () {
    $staff = workspaceAccount('Staff');
    $admin = workspaceAccount('Administrator');

    $article = [
        'module' => 'news', 'title' => 'News without evidence', 'category' => 'Event',
        'year' => 2026, 'date' => '2026-12-13', 'visibility' => 'public',
    ];
    $this->actingAs($staff)->post('/workspace/drafts', $article + ['content' => '<p><br></p>'])
        ->assertSessionHasErrors('content');
    $this->post('/workspace/drafts', $article + [
        'content' => '<h2 onclick="ignored()">Public news</h2><p><strong>A formatted article.</strong> <a href="javascript:ignored()">Read more</a></p><script>ignored()</script>',
    ])->assertRedirect();
    $draft = DB::table('submissions')->sole();
    expect($draft->evidence_path)->toBeNull();
    $path = '/workspace/drafts/'.$draft->id.'/transition';
    $this->post($path, ['status' => 'Pending Review'])->assertRedirect();
    $this->post($path, ['status' => 'Approved'])->assertForbidden();
    $this->get('/news')->assertInertia(fn (Assert $page) => $page->has('records', 0));
    $this->actingAs($admin)->post($path, ['status' => 'Approved'])->assertRedirect();
    $slug = DB::table('academic_records')->sole()->slug;
    $this->get('/news/'.$slug)->assertInertia(fn (Assert $page) => $page
        ->where('records.0.title', 'News without evidence')
        ->where('records.0.content', '<h2>Public news</h2><p><strong>A formatted article.</strong> Read more</p>')
        ->where('records.0.summary', 'Public news A formatted article. Read more'));
});
