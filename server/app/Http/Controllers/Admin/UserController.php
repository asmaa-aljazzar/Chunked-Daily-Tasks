<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;

class UserController extends Controller
{
    public function index(\Illuminate\Http\Request $request)
    {
        $filters = $request->validate(['search' => 'nullable|string|max:100', 'role' => 'nullable|in:user,admin', 'verified' => 'nullable|in:yes,no']);
        return User::query()
            ->when(trim($filters['search'] ?? ''), fn ($q, $search) => $q->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')->orWhere('email', 'like', '%'.$search.'%')))
            ->when($filters['role'] ?? null, fn ($q, $role) => $q->where('role', $role))
            ->when(isset($filters['verified']), fn ($q) => ($filters['verified'] === 'yes' ? $q->whereNotNull('email_verified_at') : $q->whereNull('email_verified_at')))
            ->latest('created_at')
            ->orderByDesc('id')
            ->paginate(10, ['id', 'name', 'email', 'role', 'email_verified_at', 'created_at']);
    }
}