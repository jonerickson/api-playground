<?php

namespace App;

use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Exception\ValidationFailedException;
use Symfony\Component\Validator\Validator\ValidatorInterface;

final readonly class BookInput
{
    public function __construct(private ValidatorInterface $validator)
    {
    }

    /**
     * @return array{title?: string, author?: string}
     */
    public function read(Request $request, bool $partial = false): array
    {
        $input = json_decode($request->getContent(), true);

        if (json_last_error() !== JSON_ERROR_NONE) {
            throw new BadRequestHttpException('The request body is not valid JSON.');
        }

        $input = array_intersect_key(is_array($input) ? $input : [], ['title' => true, 'author' => true]);
        $input = array_map(fn ($value) => is_string($value) ? mb_trim($value) : $value, $input);

        $text = new Assert\Sequentially([new Assert\NotBlank(), new Assert\Type('string'), new Assert\Length(max: 255)]);
        $violations = $this->validator->validate($input, new Assert\Collection(
            fields: ['title' => $text, 'author' => $text],
            allowMissingFields: $partial,
        ));

        if (count($violations) > 0) {
            throw new UnprocessableEntityHttpException(
                'The request validation failed.',
                new ValidationFailedException($input, $violations),
            );
        }

        return $input;
    }
}
