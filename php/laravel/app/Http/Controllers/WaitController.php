<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

class WaitController extends Controller
{
    public function __invoke()
    {
        return response()->json(['message' => $this->ask()]);
    }

    private function ask(): string
    {
        try {
            $response = Http::timeout(5)->get(config('app.upstream_url'));
            $message = $response->ok() ? $response->json('message') : null;
        } catch (ConnectionException) {
            $message = null;
        }

        abort_unless(is_string($message), 502, 'The slow service did not answer.');

        return $message;
    }
}
