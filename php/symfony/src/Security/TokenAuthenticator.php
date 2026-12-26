<?php

namespace App\Security;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\User\InMemoryUser;
use Symfony\Component\Security\Http\Authenticator\AbstractAuthenticator;
use Symfony\Component\Security\Http\Authenticator\Passport\Badge\UserBadge;
use Symfony\Component\Security\Http\Authenticator\Passport\Passport;
use Symfony\Component\Security\Http\Authenticator\Passport\SelfValidatingPassport;

final class TokenAuthenticator extends AbstractAuthenticator
{
    public function __construct(#[Autowire(env: 'JWT_SECRET')] private readonly string $secret)
    {
    }

    public function supports(Request $request): bool
    {
        return true;
    }

    public function authenticate(Request $request): Passport
    {
        // Symfony's own token support only knows "Bearer", but schemes may be written in any case.
        preg_match('/^Bearer\s+(.+)$/i', $request->headers->get('Authorization', ''), $matches);

        try {
            $claims = JWT::decode($matches[1] ?? '', new Key($this->secret, 'HS256'));
        } catch (\Throwable $e) {
            throw new AuthenticationException(previous: $e);
        }

        if (!isset($claims->exp, $claims->sub)) {
            throw new AuthenticationException('The token never ends, or is nobody\'s.');
        }

        return new SelfValidatingPassport(new UserBadge($claims->sub, fn (string $name) => new InMemoryUser($name, null)));
    }

    public function onAuthenticationSuccess(Request $request, TokenInterface $token, string $firewallName): ?Response
    {
        return null;
    }

    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): never
    {
        throw new HttpException(401, 'Unauthenticated.');
    }
}
