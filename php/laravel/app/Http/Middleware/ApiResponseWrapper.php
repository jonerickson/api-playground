<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class ApiResponseWrapper
{
    /**
     * Give every JSON response, including errors, the same envelope.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (! $response instanceof JsonResponse) {
            return $response;
        }

        $data = $response->getData(true);

        if ($response->isSuccessful()) {
            return $response->setData(['status' => 'okay', 'data' => $data['data'] ?? $data]);
        }

        $payload = ['status' => 'error', 'message' => $data['message'] ?? 'Something went wrong.'];

        if ($response->exception instanceof ValidationException) {
            $payload['message'] = 'The request validation failed.';
            $payload['details'] = $data['errors'];
        }

        return $response->setData($payload);
    }
}
