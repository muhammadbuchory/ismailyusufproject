<?php

namespace App\Http\Controllers;

use App\Auth\WorkspaceAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\File;
use Illuminate\Validation\ValidationException;
use Throwable;

final class PortfolioMediaController extends Controller
{
    public function store(Request $request)
    {
        WorkspaceAccess::from($request)->authorize('media.upload');
        $input = $request->validate([
            'label' => 'required|string|max:150',
            'kind' => 'sometimes|in:image,video',
            'file' => ['required', File::types(['jpg', 'png', 'webp', 'mp4', 'webm'])->max('20mb')],
        ]);
        $file = $input['file'];
        $mime = $file->getMimeType();
        $kind = match ($mime) {
            'image/jpeg', 'image/png', 'image/webp' => 'image',
            'video/mp4', 'video/webm' => 'video',
            default => throw ValidationException::withMessages(['file' => 'Use a JPG, PNG, WebP, MP4, or WebM file.']),
        };
        if (isset($input['kind']) && $input['kind'] !== $kind) {
            throw ValidationException::withMessages(['file' => 'Choose a file that matches this media field.']);
        }
        $id = (string) Str::uuid();
        $bytes = $file->getSize();
        $path = $file->store('portfolio-media', 'local');
        if (! $path) {
            throw ValidationException::withMessages(['file' => 'The media file could not be stored.']);
        }

        try {
            DB::table('portfolio_media')->insert([
                'id' => $id, 'kind' => $kind, 'label' => $input['label'],
                'path' => $path, 'mime_type' => $mime, 'bytes' => $bytes,
            ]);
        } catch (Throwable $error) {
            Storage::disk('local')->delete($path);

            throw $error;
        }

        return back(303)->with('uploaded_media_id', $id);
    }

    public function show(string $id)
    {
        $item = DB::table('portfolio_media')->where('id', $id)->first();
        abort_unless($item && Storage::disk('local')->exists($item->path), 404);

        return response()->file(Storage::disk('local')->path($item->path), [
            'Content-Type' => $item->mime_type,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
