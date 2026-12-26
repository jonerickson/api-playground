<?php

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\NotAcceptableHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\UnsupportedMediaTypeHttpException;

/**
 * Turns away clients that will not accept JSON, or that send anything else, before the router runs.
 */
#[AsEventListener(priority: 64)]
final class NegotiateContent
{
    public function __invoke(RequestEvent $event): void
    {
        $request = $event->getRequest();

        $accepted = array_map(strtolower(...), $request->getAcceptableContentTypes());
        if ($accepted && !array_intersect($accepted, ['*/*', 'application/*', 'application/json'])) {
            throw new NotAcceptableHttpException('This API only responds with application/json.');
        }

        $type = explode(';', $request->headers->get('Content-Type', ''))[0];
        if ($request->getContent() !== '' && strtolower(trim($type)) !== 'application/json') {
            throw new UnsupportedMediaTypeHttpException('Request bodies must be application/json.');
        }

        // Symfony would redirect to the address without the slash, but no page's address has one.
        if ($request->getPathInfo() !== '/' && str_ends_with($request->getPathInfo(), '/')) {
            throw new NotFoundHttpException('The page could not be found.');
        }
    }
}
