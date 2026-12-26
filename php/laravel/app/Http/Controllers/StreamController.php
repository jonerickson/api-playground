<?php

namespace App\Http\Controllers;

class StreamController extends Controller
{
    public function __invoke()
    {
        // Laravel flushes after each yield, and tells nginx not to hold the answer back.
        return response()->stream(function () {
            for ($n = 1; $n <= 1000; $n++) {
                yield json_encode(['id' => $n, 'title' => "Book {$n}", 'author' => "Author {$n}"])."\n";
            }
        }, headers: ['Content-Type' => 'application/x-ndjson']);
    }
}
