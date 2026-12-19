<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

final class User extends Authenticatable
{
    public const USERNAME_FORMAT = 'required|string|min:3|max:64|regex:/^[a-z0-9][a-z0-9._-]*$/';

    public const USERNAME_RULE = self::USERNAME_FORMAT.'|unique:users,username';

    protected $fillable = ['name', 'username', 'email', 'password', 'role'];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return ['password' => 'hashed'];
    }

    public function isAdmin(): bool
    {
        return $this->role === 'Administrator';
    }
}
