<?php

use App\Data\DatabaseAcademicContentRepository;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->artisan('portfolio:initialize', ['--demo' => true])->assertSuccessful();
});

function account(string $role = 'Staff'): User
{
    return User::create([
        'name' => $role, 'email' => Str::uuid().'@example.org',
        'password' => 'isolated-test-password', 'role' => $role,
    ]);
}

function draftData(array $overrides = []): array
{
    return $overrides + [
        'module' => 'research', 'title' => 'Integration research record', 'category' => 'Applied research',
        'summary' => 'A sufficiently detailed summary of the research activity.', 'year' => 2026,
        'visibility' => 'public', 'objectives' => ['Determine the outcome'],
    ];
}

it('serves each public page using persisted fixtures and rejects unknown records', function () {
    $catalog = app(DatabaseAcademicContentRepository::class)->catalog();
    foreach (array_merge(['', 'profile', 'voices', 'cv', 'statistics', 'contact'], array_keys($catalog)) as $module) {
        $this->get('/'.$module)->assertOk();
    }
    $this->get('/research/research-1')->assertInertia(fn (Assert $page) => $page->has('records', 1)->where('detail', true));
    $this->get('/research/missing')->assertNotFound();
    $this->get('/unknown-section')->assertNotFound();
});

it('authenticates by email or username and signs out a persisted account', function () {
    $user = account();
    $this->get('/backend')->assertRedirect('/login');
    $this->post('/login', ['identifier' => $user->email, 'password' => 'wrong'])->assertSessionHasErrors('identifier');
    $this->post('/login', ['identifier' => $user->email, 'password' => 'isolated-test-password'])->assertRedirect('/backend');
    $this->get('/backend')->assertInertia(fn (Assert $page) => $page->where('workspace.user.id', $user->id)->has('workspace.users', 0));
    $this->post('/logout')->assertRedirect('/login');
    $this->assertGuest();
    $user->update(['username' => 'test.staff']);
    $this->post('/login', ['identifier' => 'Test.Staff', 'password' => 'isolated-test-password'])->assertRedirect('/backend');
    $this->assertAuthenticatedAs($user);
});

it('publishes only after authorized review and restricts evidence access', function () {
    $owner = account();
    $other = account();
    $admin = account('Administrator');
    Storage::fake('local');
    $this->actingAs($owner)->post('/workspace/drafts', draftData())->assertRedirect();
    $draft = DB::table('submissions')->first();
    $path = '/workspace/drafts/'.$draft->id;
    $this->post($path.'/transition', ['status' => 'Pending Review'])->assertSessionHasErrors('evidence');
    $this->post($path, draftData([
        'evidence' => UploadedFile::fake()->createWithContent('proof.pdf', "%PDF-1.4\nTest document"),
    ]))->assertRedirect();
    Storage::disk('local')->assertExists(DB::table('submissions')->where('id', $draft->id)->value('evidence_path'));
    $this->post($path.'/transition', ['status' => 'Pending Review'])->assertRedirect();
    $this->post($path, draftData())->assertForbidden();
    $this->post($path.'/transition', ['status' => 'Approved'])->assertForbidden();
    $this->actingAs($other)->get($path.'/evidence')->assertForbidden();
    $this->assertDatabaseMissing('academic_records', ['slug' => 'integration-research-record-'.substr($draft->id, 0, 12)]);
    $this->actingAs($admin)->get($path.'/evidence')->assertDownload('proof.pdf');
    $this->post($path.'/transition', ['status' => 'Approved'])->assertRedirect();
    $this->post($path.'/transition', ['status' => 'Approved'])->assertConflict();
    $slug = DB::table('academic_records')->where('id', DB::table('submissions')->where('id', $draft->id)->value('academic_record_id'))->value('slug');
    $this->get('/research/'.$slug)->assertInertia(fn (Assert $page) => $page->where('records.0.title', 'Integration research record')->where('records.0.year', 2026));
    $this->assertDatabaseCount('submission_events', 3);
});

it('keeps the published version while reviewing a revision and preserves review feedback', function () {
    $admin = account('Administrator');
    Storage::fake('local');
    $published = DB::table('academic_records')->where('slug', 'research-1')->first();
    $this->actingAs($admin)->post('/workspace/records/'.$published->id.'/revise')->assertRedirect();
    $draft = DB::table('submissions')->first();
    $path = '/workspace/drafts/'.$draft->id;
    $this->post($path, draftData(['title' => 'Updated research title',
        'evidence' => UploadedFile::fake()->createWithContent('proof.pdf', "%PDF-1.4\nTest document")]))->assertRedirect();
    $this->post($path.'/transition', ['status' => 'Pending Review'])->assertRedirect();
    $this->post($path.'/transition', ['status' => 'Rejected'])->assertSessionHasErrors('feedback');
    $this->post($path.'/transition', ['status' => 'Rejected', 'feedback' => 'Please verify the title.'])->assertRedirect();
    expect(DB::table('academic_records')->where('id', $published->id)->value('data'))->toBe($published->data);
    $this->assertDatabaseHas('submission_events', ['submission_id' => $draft->id, 'status' => 'Rejected', 'feedback' => 'Please verify the title.']);
});

it('checks credential mode, revocation and expiry before serializing restricted CV content', function () {
    $record = draftData(['title' => 'Restricted CV entry', 'visibility' => 'private']);
    DB::table('academic_records')->insert(['module' => 'research', 'slug' => 'restricted', 'visibility' => 'private', 'data' => json_encode($record)]);
    $this->get('/research/restricted')->assertNotFound();
    $this->get('/cv?mode=private')->assertForbidden();
    $admin = account('Administrator');
    $response = $this->actingAs($admin)->post('/workspace/credentials', ['mode' => 'private', 'hours' => 2]);
    $response->assertRedirect();
    $code = session('issued_code');
    expect($code)->toBeString()->toHaveLength(40);
    expect(DB::table('cv_credentials')->value('digest'))->toBe(hash('sha256', $code));
    $this->post('/cv/access', ['mode' => 'extended', 'code' => $code])->assertSessionHasErrors('code');
    $this->post('/cv/access', ['mode' => 'private', 'code' => $code])->assertRedirect('/cv?mode=private');
    $this->get('/cv?mode=private')->assertInertia(fn (Assert $page) => $page->where('cvMode', 'private')->has('cvSections.research', 4));
    $this->get('/cv')->assertInertia(fn (Assert $page) => $page->has('cvSections.research', 3));
    $this->travel(3)->hours();
    $this->get('/cv?mode=private')->assertForbidden();
    $this->travelBack();
    $this->delete('/workspace/credentials/'.DB::table('cv_credentials')->value('id'))->assertRedirect();
    $this->get('/cv?mode=private')->assertForbidden();
});

it('stores validated contact messages without sending email and protects the inbox', function () {
    config(['services.portfolio.contact_notify_to' => 'legacy@example.org']);
    Mail::shouldReceive('raw')->never();
    $payload = ['name' => 'Academic Visitor', 'email' => 'visitor@example.org', 'subject' => 'Project enquiry',
        'message' => 'Could we discuss the project at your earliest convenience?', 'consent' => true];
    $this->post('/contact', $payload + ['website' => 'spam'])->assertSessionHasErrors('website');
    $this->post('/contact', $payload)->assertRedirect('/contact');
    $message = DB::table('contact_messages')->sole();
    $staff = account();
    $this->actingAs($staff)->get('/backend')->assertInertia(fn (Assert $page) => $page->has('workspace.messages', 0));
    $this->get('/backend/messages')->assertForbidden();
    $this->post('/workspace/messages/'.$message->id.'/read')->assertForbidden();
    $this->actingAs(account('Administrator'))->post('/workspace/messages/'.$message->id.'/read')->assertRedirect();
    expect(DB::table('contact_messages')->value('read_at'))->not->toBeNull();
    $this->get('/backend/testimonials-messages')->assertRedirect('/backend/testimonials');
    $this->post('/workspace/roles', [
        'name' => 'Inbox reader', 'panels' => ['messages'], 'modules' => [], 'actions' => [],
    ])->assertRedirect();
    $staff->update(['role' => 'Inbox reader']);
    $this->actingAs($staff)->get('/backend/messages')->assertInertia(fn (Assert $page) => $page
        ->has('workspace.messages', 1)
        ->has('workspace.voices', 0));
    $this->get('/backend/testimonials')->assertForbidden();
    $this->post('/workspace/messages/'.$message->id.'/read')->assertForbidden();

    DB::table('workspace_roles')->where('name', 'Inbox reader')->update([
        'permissions' => json_encode(['panels' => ['testimonials-messages'], 'actions' => ['message.manage']]),
    ]);
    $this->get('/backend/messages')->assertOk();
    $this->get('/backend/testimonials')->assertOk();
    $this->post('/workspace/messages/'.$message->id.'/read', ['read' => false])->assertRedirect();
    expect(DB::table('contact_messages')->value('read_at'))->toBeNull();
});

it('checks local contact verification on the server and consumes it after submission', function () {
    app()->instance('env', 'local');
    $this->withoutMiddleware(PreventRequestForgery::class);
    $payload = ['name' => 'Academic Visitor', 'email' => 'visitor@example.org', 'subject' => 'Project enquiry',
        'message' => 'Could we discuss the project at your earliest convenience?', 'consent' => true];
    $this->post('/contact', $payload + ['captcha' => '5'])->assertSessionHasErrors('captcha');
    $this->get('/contact')->assertInertia(fn (Assert $page) => $page
        ->where('contactCaptcha.question', fn ($question) => preg_match('/^What is [1-9] [ +]+[1-9][?]$/', $question) === 1));
    $this->post('/contact', $payload + ['captcha' => '99'])->assertSessionHasErrors('captcha');
    $this->assertDatabaseCount('contact_messages', 0);
    $this->get('/contact');
    $answer = session('contact_challenge.answer');
    $this->post('/contact', $payload + ['captcha' => $answer])->assertStatus(303);
    $this->post('/contact', $payload + ['captcha' => $answer])->assertSessionHasErrors('captcha');
    $this->assertDatabaseCount('contact_messages', 1);
});

it('requires a verified captcha before saving and confirms only successful contact submissions', function () {
    $payload = ['name' => 'Academic Visitor', 'email' => 'visitor@example.org', 'subject' => 'Project enquiry',
        'message' => 'Could we discuss the project at your earliest convenience?', 'consent' => true];

    config(['services.recaptcha.site_key' => 'test-site']);
    $this->post('/contact', $payload)->assertSessionHasErrors('captcha');
    config(['services.recaptcha.site_key' => 'test-site', 'services.recaptcha.secret_key' => 'test-secret']);
    Http::fake(['https://www.google.com/recaptcha/api/siteverify' => Http::sequence()
        ->push(['success' => false])->pushStatus(503)->push(['success' => true])]);
    $this->get('/contact')->assertInertia(fn (Assert $page) => $page
        ->where('contactCaptcha.required', true)->where('contactCaptcha.siteKey', 'test-site')
        ->where('contactSent', false));
    $this->post('/contact', $payload)->assertSessionHasErrors('captcha');
    Http::assertNothingSent();
    $this->post('/contact', $payload + ['captcha' => 'rejected'])->assertSessionHasErrors('captcha');
    $this->post('/contact', $payload + ['captcha' => 'unavailable'])->assertSessionHasErrors('captcha');
    $this->assertDatabaseCount('contact_messages', 0);
    $this->post('/contact', $payload + ['captcha' => 'accepted'])
        ->assertStatus(303)->assertRedirect('/contact')->assertSessionHas('contact_sent', true);
    $this->get('/contact')->assertInertia(fn (Assert $page) => $page->where('contactSent', true));
    $this->assertDatabaseCount('contact_messages', 1);
    Http::assertSent(fn ($request) => $request['secret'] === 'test-secret' && $request['response'] === 'accepted');
});

it('requires a separate arithmetic verification for local testimonials', function () {
    app()->instance('env', 'local');
    $this->withoutMiddleware(PreventRequestForgery::class);
    $payload = ['name' => 'Visitor with verification', 'position' => 'Lecturer', 'institution' => 'Example University', 'quote' => 'A testimonial awaiting review.'];
    $this->from('/voices')->post('/testimonials', $payload)->assertSessionHasErrors('captcha');
    $this->get('/voices')->assertInertia(fn (Assert $page) => $page->has('testimonialCaptcha.question'));
    $answer = session('testimonial_challenge.answer');
    $this->get('/contact');
    $this->from('/voices')->post('/testimonials', $payload + ['captcha' => $answer])->assertRedirect('/voices');
    $this->from('/voices')->post('/testimonials', $payload + ['captcha' => $answer])->assertSessionHasErrors('captcha');

    $voices = collect(app(DatabaseAcademicContentRepository::class)->allVoices())->where('name', $payload['name']);
    expect($voices)->toHaveCount(1);
    expect($voices->first()['status'])->toBe('unpublished');
});

it('accepts visitor testimonials for review and ignores a requested published status', function () {
    $this->post('/testimonials', ['name' => 'Visitor'])->assertSessionHasErrors(['quote', 'position', 'institution']);

    $this->from('/')->post('/testimonials', [
        'name' => 'Visitor',
        'position' => 'Lecturer',
        'institution' => 'Example University',
        'quote' => 'A testimonial submitted by a visitor.',
        'status' => 'published',
    ])->assertStatus(303)->assertRedirect('/');

    $repository = app(DatabaseAcademicContentRepository::class);
    expect(collect($repository->allVoices())->firstWhere('name', 'Visitor'))
        ->toMatchArray(['quote' => 'A testimonial submitted by a visitor.', 'status' => 'unpublished']);
    expect(collect($repository->voices())->firstWhere('name', 'Visitor'))->toBeNull();
});

it('updates public profile and testimonials, creates staff accounts and stores record order', function () {
    $admin = account('Administrator');
    $this->actingAs($admin)->post('/workspace/profile', [
        'name' => 'Academic Owner', 'brandName' => 'Academic Portfolio', 'initials' => 'AO',
        'interests' => ['Research'], 'socials' => [],
    ])->assertRedirect();
    $this->post('/workspace/voices', ['name' => 'Colleague', 'quote' => 'A verified quote.'])->assertRedirect();
    $voices = app(DatabaseAcademicContentRepository::class)->voices();
    $voice = collect($voices)->firstWhere('name', 'Colleague');
    expect($voice['quote'])->toBe('A verified quote.');
    $this->post('/workspace/voices', ['id' => $voice['id'], 'name' => 'Updated colleague', 'quote' => 'An updated quote.'])->assertRedirect();
    $this->get('/about')->assertRedirect('/profile')->assertStatus(301);
    $this->get('/profile')->assertInertia(fn (Assert $page) => $page->where('profile.name', 'Academic Owner')->where('voices.'.(count($voices) - 1).'.name', 'Updated colleague'));
    $statusPath = '/workspace/voices/'.$voice['id'].'/status';
    $this->post($statusPath, ['status' => 'unpublished'])->assertRedirect();
    expect(collect(app(DatabaseAcademicContentRepository::class)->allVoices())->firstWhere('id', $voice['id']))
        ->toMatchArray(['status' => 'unpublished', 'quote' => 'An updated quote.']);
    foreach (['/', '/voices'] as $path) {
        $this->get($path)->assertInertia(fn (Assert $page) => $page->where('voices',
            fn ($voices) => collect($voices)->firstWhere('id', $voice['id']) === null));
    }
    $this->post($statusPath, ['status' => 'published'])->assertRedirect();
    expect(collect(app(DatabaseAcademicContentRepository::class)->voices())->firstWhere('id', $voice['id']))
        ->toMatchArray(['status' => 'published', 'quote' => 'An updated quote.']);
    $this->delete('/workspace/voices/'.$voice['id'])->assertRedirect();
    expect(collect(app(DatabaseAcademicContentRepository::class)->voices())->firstWhere('id', $voice['id']))->toBeNull();
    $this->post('/workspace/users', ['name' => 'New staff', 'username' => 'New.Staff', 'email' => 'new@example.org', 'role' => 'Staff',
        'password' => 'isolated-staff-password', 'password_confirmation' => 'isolated-staff-password'])->assertRedirect();
    $this->assertDatabaseHas('users', ['email' => 'new@example.org', 'username' => 'new.staff', 'role' => 'Staff']);
    $first = DB::table('academic_records')->where('slug', 'research-1')->value('id');
    $this->post('/workspace/records/'.$first.'/order', ['direction' => 1])->assertRedirect();
    $this->post('/workspace/preferences', ['directoryPageSize' => 6])->assertRedirect();
    $this->get('/research')->assertInertia(fn (Assert $page) => $page->where('records.1.id', 'research-1')->where('directoryPageSize', 6));
});
