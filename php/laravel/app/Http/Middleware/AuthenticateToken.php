<?php

namespace App\Http\Middleware;

use Closure;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Throwable;
use UnexpectedValueException;

/**
 * The interface makes Laravel run this before it looks up the book in the URL.
 */
class AuthenticateToken implements AuthenticatesRequests
{
    public function handle(Request $request, Closure $next): Response
    {
        $key = new Key(config('app.jwt_secret'), 'HS256');

        try {
            $claims = JWT::decode((string) $request->bearerToken(), $key);
            isset($claims->exp) || throw new UnexpectedValueException('The token never ends.');
        } catch (Throwable) {
            abort(401, 'Unauthenticated.');
        }

        $request->attributes->set('username', $claims->sub);

        return $next($request);
    }
}
