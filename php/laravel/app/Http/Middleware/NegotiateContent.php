<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class NegotiateContent
{
    /**
     * Turn away clients that will not accept JSON, or that send anything else.
     */
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless($request->accepts('application/json'), 406, 'This API only responds with application/json.');

        if ($request->getContent() !== '') {
            $type = Str::before((string) $request->header('Content-Type'), ';');
            abort_unless(strtolower(trim($type)) === 'application/json', 415, 'Request bodies must be application/json.');
        }

        // Laravel ignores a slash at the end, but no page's address has one.
        abort_if($request->path() !== '/' && str_ends_with($request->getPathInfo(), '/'), 404);

        return $next($request);
    }
}
