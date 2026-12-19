<?php

namespace App\Http\Controllers;

use App\Auth\WorkspaceAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

final class WorkspaceRoleController extends Controller
{
    public function save(Request $request, ?int $id = null)
    {
        abort_unless($request->user()->isAdmin(), 403);
        $role = $id === null ? null : DB::table('workspace_roles')->where('id', $id)->first();
        abort_if($id !== null && $role === null, 404);

        $input = $request->validate([
            ...($role ? [] : ['name' => ['required', 'string', 'max:60', 'regex:/^[a-zA-Z0-9][a-zA-Z0-9 _-]*$/', 'not_regex:/^administrator$/i', 'unique:workspace_roles,name']]),
            'panels' => 'present|array|list',
            'panels.*' => ['required', 'string', 'distinct', Rule::in(array_keys(WorkspaceAccess::PANELS))],
            'modules' => 'present|array|list',
            'modules.*' => ['required', 'string', 'distinct', Rule::exists('academic_modules', 'slug')],
            'actions' => 'present|array|list',
            'actions.*' => ['required', 'string', 'distinct', Rule::in(array_keys(WorkspaceAccess::ACTIONS))],
        ]);
        unset($input['name']);
        $permissions = json_encode($input, JSON_THROW_ON_ERROR);
        if ($role) {
            DB::table('workspace_roles')->where('id', $role->id)->update(['permissions' => $permissions]);
        } else {
            DB::table('workspace_roles')->insert(['name' => $request->string('name')->toString(), 'permissions' => $permissions]);
        }

        return back(303);
    }
}
