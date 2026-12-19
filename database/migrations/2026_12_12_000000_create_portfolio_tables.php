<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->string('password');
            $table->string('role');
            $table->rememberToken();
            $table->timestamps();
        });
        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
        Schema::create('cache', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->mediumText('value');
            $table->integer('expiration')->index();
        });
        Schema::create('cache_locks', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->string('owner');
            $table->integer('expiration')->index();
        });
        Schema::create('portfolio_settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->json('value');
        });
        Schema::create('academic_records', function (Blueprint $table) {
            $table->id();
            $table->string('module', 60);
            $table->string('slug', 120);
            $table->string('visibility', 12);
            $table->unsignedInteger('position')->default(0);
            $table->json('data');
            $table->timestamps();
            $table->unique(['module', 'slug']);
            $table->index(['module', 'visibility', 'position']);
        });
        Schema::create('submissions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->foreignId('academic_record_id')->nullable()->constrained()->nullOnDelete();
            $table->string('module', 60);
            $table->string('status', 20)->index();
            $table->json('data');
            $table->string('evidence_path')->nullable();
            $table->string('evidence_name')->nullable();
            $table->unsignedInteger('evidence_size')->nullable();
            $table->text('feedback')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'status']);
        });
        Schema::create('submission_events', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('submission_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('status', 20);
            $table->text('feedback')->nullable();
            $table->timestamp('created_at');
        });
        Schema::create('contact_messages', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email');
            $table->string('subject');
            $table->text('message');
            $table->dateTime('read_at')->nullable();
            $table->dateTime('created_at');
        });
        Schema::create('cv_credentials', function (Blueprint $table) {
            $table->id();
            $table->string('digest', 64)->unique();
            $table->string('mode', 12);
            $table->dateTime('expires_at');
            $table->dateTime('revoked_at')->nullable();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
        });
    }

    public function down(): void
    {
        foreach (['cv_credentials', 'contact_messages', 'submission_events', 'submissions', 'academic_records',
            'portfolio_settings', 'cache_locks', 'cache', 'sessions', 'users'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
