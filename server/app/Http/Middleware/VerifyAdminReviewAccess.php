<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyAdminReviewAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        // Local development already restricts these routes to authenticated
        // admins. A seeded admin may not have a working email service yet.
        if (app()->isLocal() && $request->user()?->role === 'admin') {
            return $next($request);
        }

        return app(EnsureEmailIsVerified::class)->handle($request, $next);
    }
}
