<?php

namespace App\Http\Controllers;

use App\Models\ContactMessage;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ContactMessageController extends Controller
{
    private const CATEGORIES = ['feedback', 'bug', 'suggestion', 'account', 'other'];
    private const STATUSES = ['new', 'in_review', 'resolved'];

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:255',
            'category' => ['required', Rule::in(self::CATEGORIES)],
            'subject' => 'required|string|max:160',
            'message' => 'required|string|min:10|max:5000',
        ]);

        // The signed-in identity is authoritative; guests can report sign-in issues.
        $user = $request->user('sanctum');
        ContactMessage::create([
            ...$data,
            'user_id' => $user?->id,
            'name' => $user?->name ?? $data['name'],
            'email' => $user?->email ?? strtolower($data['email']),
            'status' => 'new',
        ]);

        return response()->json(['message' => 'Your message has been received.'], 201);
    }

    public function index(Request $request)
    {
        $data = $request->validate([
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'category' => ['nullable', Rule::in(self::CATEGORIES)],
            'search' => 'nullable|string|max:100',
        ]);
        $query = ContactMessage::query();
        foreach (['status', 'category'] as $field) {
            if (!empty($data[$field])) $query->where($field, $data[$field]);
        }
        if (!empty($data['search'])) {
            $search = $data['search'];
            $query->where(fn ($q) => $q->where('subject', 'like', '%'.$search.'%')
                ->orWhere('name', 'like', '%'.$search.'%')
                ->orWhere('email', 'like', '%'.$search.'%'));
        }
        return response()->json($query->latest('id')->paginate(20))->header('Cache-Control', 'private, no-store');
    }

    public function update(Request $request, ContactMessage $contactMessage)
    {
        $data = $request->validate(['status' => ['required', Rule::in(self::STATUSES)]]);
        $contactMessage->update($data);
        return response()->json($contactMessage)->header('Cache-Control', 'private, no-store');
    }
}
