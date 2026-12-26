<?php

namespace App\Controller;

use App\Envelope;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Contracts\HttpClient\Exception\ExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;

final class WorkController
{
    private const int BELOW = 100_000;

    #[Route('/wait', methods: 'GET')]
    public function wait(HttpClientInterface $client, #[Autowire(env: 'UPSTREAM_URL')] string $url): Response
    {
        return Envelope::okay(['message' => $this->ask($client, $url)]);
    }

    #[Route('/primes', methods: 'GET')]
    public function primes(): Response
    {
        return Envelope::okay(['below' => self::BELOW, 'count' => $this->count()]);
    }

    #[Route('/stream', methods: 'GET')]
    public function stream(): Response
    {
        // Symfony flushes after each line, and the last header tells nginx not to hold the answer back.
        return new StreamedResponse($this->books(), headers: [
            'Content-Type' => 'application/x-ndjson',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    private function ask(HttpClientInterface $client, string $url): string
    {
        try {
            $response = $client->request('GET', $url, ['max_duration' => 5]);
            $message = $response->getStatusCode() === 200 ? $response->toArray()['message'] ?? null : null;
        } catch (ExceptionInterface) {
            $message = null;
        }

        return is_string($message) ? $message : throw new HttpException(502, 'The slow service did not answer.');
    }

    private function count(): int
    {
        $marked = array_fill(0, self::BELOW, false);

        for ($i = 2; $i * $i < self::BELOW; $i++) {
            if (!$marked[$i]) {
                for ($multiple = $i * $i; $multiple < self::BELOW; $multiple += $i) {
                    $marked[$multiple] = true;
                }
            }
        }

        $count = 0;
        for ($i = 2; $i < self::BELOW; $i++) {
            if (!$marked[$i]) {
                $count++;
            }
        }

        return $count;
    }

    private function books(): iterable
    {
        for ($n = 1; $n <= 1000; $n++) {
            yield json_encode(['id' => $n, 'title' => "Book {$n}", 'author' => "Author {$n}"])."\n";
        }
    }
}
