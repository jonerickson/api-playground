<?php

namespace App\EventListener;

use App\Envelope;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\Routing\Exception\ResourceNotFoundException;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/**
 * Runs after Symfony has logged the error.
 */
#[AsEventListener(priority: -64)]
final class DescribeErrors
{
    public function __invoke(ExceptionEvent $event): void
    {
        $error = $event->getThrowable();

        if (!$error instanceof HttpExceptionInterface) {
            $event->setResponse(Envelope::error('Something went wrong.', 500));

            return;
        }

        $message = match (true) {
            $error->getPrevious() instanceof ResourceNotFoundException => 'The page could not be found.',
            $error->getStatusCode() === 405 => 'The method is not allowed.',
            $error->getStatusCode() === 429 => 'Too many requests.',
            default => $error->getMessage(),
        };

        $details = [];
        if ($error->getPrevious() instanceof ValidationFailedException) {
            foreach ($error->getPrevious()->getViolations() as $violation) {
                $details[trim($violation->getPropertyPath(), '[]')][] = $violation->getMessage();
            }
        }

        $event->setResponse(Envelope::error($message, $error->getStatusCode(), $details, $error->getHeaders()));
    }
}
