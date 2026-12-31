<?php

namespace App\Http\Middleware;

use App\Support\BetaAdmission;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class BetaAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless($request->user() && BetaAdmission::canSignIn($request->user()),403,'A beta invitation is required.');
        return $next($request);
    }
}
