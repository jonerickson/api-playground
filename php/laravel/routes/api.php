<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\BookController;
use App\Http\Middleware\AuthenticateToken;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json([
    'message' => 'Okay',
    'language' => 'PHP',
    'framework' => 'Laravel',
    'packages' => ['Eloquent', 'php-jwt'],
]));

Route::post('/login', [AuthController::class, 'store']);

Route::middleware(AuthenticateToken::class)->group(function () {
    Route::get('/me', [AuthController::class, 'show']);
    // Not apiResource, which would also answer PATCH.
    Route::get('/books', [BookController::class, 'index']);
    Route::post('/books', [BookController::class, 'store']);
    Route::get('/books/{book}', [BookController::class, 'show']);
    Route::put('/books/{book}', [BookController::class, 'update']);
    Route::delete('/books/{book}', [BookController::class, 'destroy']);
});
