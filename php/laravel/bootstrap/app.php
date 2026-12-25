<?php

use App\Http\Middleware\ApiResponseWrapper;
use App\Http\Middleware\NegotiateContent;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        apiPrefix: '',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->prepend(ApiResponseWrapper::class);
        $middleware->api(prepend: [NegotiateContent::class]);
        $middleware->throttleApi();
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->shouldRenderJsonWhen(fn () => true);

        $exceptions->render(function (HttpExceptionInterface $e) {
            $message = match (true) {
                $e->getPrevious() instanceof ModelNotFoundException => 'The book could not be found.',
                $e->getStatusCode() === 404 => 'The page could not be found.',
                $e->getStatusCode() === 405 => 'The method is not allowed.',
                $e->getStatusCode() === 429 => 'Too many requests.',
                default => $e->getMessage(),
            };

            return response()->json(['message' => $message], $e->getStatusCode(), $e->getHeaders());
        });
    })->create();
