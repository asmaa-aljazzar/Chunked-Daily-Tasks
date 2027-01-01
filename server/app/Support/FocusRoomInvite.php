<?php

namespace App\Support;

final class FocusRoomInvite
{
    public static function rules(): array
    {
        return ['nullable', 'string', 'regex:/^[A-Za-z0-9]{40}$/D'];
    }

    public static function token(mixed $value): ?string
    {
        return is_string($value) && preg_match('/^[A-Za-z0-9]{40}$/D', $value) ? $value : null;
    }
}
