<?php

namespace App\Controller;

use App\Envelope;
use Firebase\JWT\JWT;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

final class SessionController
{
    private const int TOKEN_LIFETIME = 3600;

    #[Route('/', methods: 'GET')]
    public function about(): Response
    {
        return Envelope::okay([
            'message' => 'Okay',
            'language' => 'PHP',
            'framework' => 'Symfony',
            'packages' => ['Doctrine', 'Validator', 'RateLimiter', 'php-jwt'],
        ]);
    }

    #[Route('/login', methods: 'POST')]
    public function login(Request $request, #[Autowire(env: 'JWT_SECRET')] string $secret): Response
    {
        if ($request->getUser() !== 'test' || $request->getPassword() !== 'test') {
            throw new HttpException(401, 'Bad username or password.');
        }

        $claims = ['sub' => 'test', 'exp' => time() + self::TOKEN_LIFETIME];

        return Envelope::okay([
            'access_token' => JWT::encode($claims, $secret, 'HS256'),
            'type' => 'bearer',
            'expires_in' => self::TOKEN_LIFETIME,
        ]);
    }

    #[Route('/me', methods: 'GET')]
    public function me(#[CurrentUser] UserInterface $user): Response
    {
        return Envelope::okay(['logged_in_as' => $user->getUserIdentifier()]);
    }
}
