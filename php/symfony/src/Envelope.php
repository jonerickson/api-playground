<?php

namespace App;

use Symfony\Component\HttpFoundation\JsonResponse;

/**
 * The shape every answer has, including errors.
 */
final class Envelope
{
    public static function okay(mixed $data, int $status = 200): JsonResponse
    {
        return new JsonResponse(['status' => 'okay', 'data' => $data], $status);
    }

    public static function error(string $message, int $status, array $details = [], array $headers = []): JsonResponse
    {
        $body = ['status' => 'error', 'message' => $message];

        if ($details !== []) {
            $body['details'] = $details;
        }

        return new JsonResponse($body, $status, $headers);
    }
}
