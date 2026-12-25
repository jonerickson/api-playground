<?php

namespace App\Http\Controllers;

use Firebase\JWT\JWT;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    private const TOKEN_LIFETIME = 3600;

    public function store(Request $request)
    {
        abort_unless(
            $request->getUser() === 'test' && $request->getPassword() === 'test',
            401,
            'Bad username or password.',
        );

        $claims = ['sub' => 'test', 'exp' => time() + self::TOKEN_LIFETIME];

        return response()->json([
            'access_token' => JWT::encode($claims, config('app.jwt_secret'), 'HS256'),
            'type' => 'bearer',
            'expires_in' => self::TOKEN_LIFETIME,
        ]);
    }

    public function show(Request $request)
    {
        return response()->json(['logged_in_as' => $request->attributes->get('username')]);
    }
}
