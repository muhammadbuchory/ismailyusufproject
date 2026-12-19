<?php

use App\Auth\WorkspaceAccess;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspace_roles', function (Blueprint $table) {
            $table->id();
            $table->string('name', 60)->unique();
            $table->json('permissions');
        });

        DB::table('workspace_roles')->insert([
            'name' => 'Staff',
            'permissions' => json_encode([
                'panels' => WorkspaceAccess::STAFF_PANELS,
                'modules' => DB::table('academic_modules')->pluck('slug')->all(),
                'actions' => WorkspaceAccess::STAFF_ACTIONS,
            ], JSON_THROW_ON_ERROR),
        ]);
    }

    public function down(): void
    {
        DB::table('users')->whereNotIn('role', ['Administrator', 'Staff'])->update(['role' => 'Staff']);
        Schema::dropIfExists('workspace_roles');
    }
};
