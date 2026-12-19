<?php

use App\Http\Controllers\AccessController;
use App\Http\Controllers\PortfolioController;
use App\Http\Controllers\PortfolioMediaController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\WorkspaceRoleController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/login', [AccessController::class, 'loginPage'])->name('login');
Route::post('/login', [AccessController::class, 'login'])->middleware('throttle:workspace-login');
Route::post('/logout', [AccessController::class, 'logout'])->middleware('auth');
Route::post('/contact', [AccessController::class, 'contact'])->middleware('throttle:portfolio-contact');
Route::post('/testimonials', [WorkspaceController::class, 'submitVoice'])->middleware('throttle:portfolio-testimonials');
Route::post('/cv/access', [AccessController::class, 'unlock'])->middleware('throttle:cv-access');
Route::get('/cv', [PortfolioController::class, 'show'])->defaults('section', 'cv')->middleware('cache.headers:private;no_store');

Route::get('/portfolio-media/{id}', [PortfolioMediaController::class, 'show'])->whereUuid('id');

Route::get('/backend', [WorkspaceController::class, 'index'])->middleware(['auth', 'cache.headers:private;no_store'])->name('backend');
Route::get('/backend/{panel}', [WorkspaceController::class, 'index'])->middleware(['auth', 'cache.headers:private;no_store']);
Route::get('/dashboard/{panel?}', function (Request $request, ?string $panel = null) {
    $path = $panel === null ? '/backend' : '/backend/'.rawurlencode($panel);
    $query = $request->getQueryString();

    return redirect($path.($query !== null ? '?'.$query : ''));
})->middleware('auth');
Route::prefix('workspace')->middleware('auth')->group(function () {
    Route::post('/drafts', [WorkspaceController::class, 'save']);
    Route::post('/drafts/{id}', [WorkspaceController::class, 'save'])->whereUuid('id');
    Route::delete('/drafts/{id}', [WorkspaceController::class, 'discard'])->whereUuid('id');
    Route::post('/drafts/{id}/transition', [WorkspaceController::class, 'transition'])->whereUuid('id');
    Route::get('/drafts/{id}/evidence', [WorkspaceController::class, 'evidence'])->whereUuid('id')->middleware('cache.headers:private;no_store');
    Route::post('/records/{id}/revise', [WorkspaceController::class, 'revise'])->whereNumber('id');
    Route::post('/records/{id}/order', [WorkspaceController::class, 'order'])->whereNumber('id');
    Route::delete('/records/{id}', [WorkspaceController::class, 'unpublish'])->whereNumber('id');
    Route::post('/media', [PortfolioMediaController::class, 'store']);
    Route::post('/profile', [WorkspaceController::class, 'profile']);
    Route::post('/modules/{module}', [WorkspaceController::class, 'updateModule']);
    Route::post('/views', [WorkspaceController::class, 'views']);
    Route::post('/voices', [WorkspaceController::class, 'saveVoice']);
    Route::post('/voices/{id}/status', [WorkspaceController::class, 'updateVoiceStatus']);
    Route::delete('/voices/{id}', [WorkspaceController::class, 'deleteVoice']);
    Route::post('/preferences', [WorkspaceController::class, 'preferences']);
    Route::post('/messages/{id}/read', [WorkspaceController::class, 'read'])->whereNumber('id');
    Route::post('/roles/{id?}', [WorkspaceRoleController::class, 'save'])->whereNumber('id');
    Route::post('/users', [WorkspaceController::class, 'createUser']);
    Route::post('/users/{id}', [WorkspaceController::class, 'updateUser'])->whereNumber('id');
    Route::post('/users/{id}/password', [WorkspaceController::class, 'resetPassword'])->whereNumber('id');
    Route::post('/credentials', [WorkspaceController::class, 'issue']);
    Route::delete('/credentials/{id}', [WorkspaceController::class, 'revoke'])->whereNumber('id');
});

Route::get('/', [PortfolioController::class, 'show'])->name('home');
Route::permanentRedirect('/about', '/profile');
Route::get('/{section}/{id?}', [PortfolioController::class, 'show'])
    ->where('section', 'home|profile|research|publications|teaching|supervision|news|voices|statistics|contact|education|appointments|industry-experience|work-experience|memberships|awards|publishing|conferences|intellectual-property|community|certifications|consultancy|involvement')
    ->name('portfolio');
