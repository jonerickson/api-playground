<?php

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimit;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

final readonly class LimitRequests
{
    public function __construct(private RateLimiterFactoryInterface $apiLimiter)
    {
    }

    #[AsEventListener(priority: 128)]
    public function count(RequestEvent $event): void
    {
        $request = $event->getRequest();
        $limit = $this->apiLimiter->create($request->getClientIp())->consume();
        $request->attributes->set(RateLimit::class, $limit);

        if (!$limit->isAccepted()) {
            // Symfony rounds up, which can be a second more than the window lasts.
            $wait = $limit->getRetryAfter()->getTimestamp() - time();
            throw new TooManyRequestsHttpException(max(1, min(60, $wait)));
        }
    }

    #[AsEventListener]
    public function describe(ResponseEvent $event): void
    {
        $limit = $event->getRequest()->attributes->get(RateLimit::class);

        $event->getResponse()->headers->add([
            'X-RateLimit-Limit' => $limit->getLimit(),
            'X-RateLimit-Remaining' => $limit->getRemainingTokens(),
        ]);
    }
}
