<?php

namespace App\Controller;

use App\BookInput;
use App\Entity\Book;
use App\Envelope;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/books')]
final class BookController
{
    public function __construct(
        private readonly EntityManagerInterface $entities,
        private readonly BookInput $input,
    ) {
    }

    #[Route('', methods: 'GET')]
    public function index(): Response
    {
        return Envelope::okay($this->entities->getRepository(Book::class)->findBy([], ['id' => 'ASC']));
    }

    #[Route('/{id}', methods: 'GET')]
    public function show(string $id): Response
    {
        return Envelope::okay($this->find($id));
    }

    #[Route('', methods: 'POST')]
    public function create(Request $request): Response
    {
        $book = (new Book())->fill($this->input->read($request));
        $this->entities->persist($book);
        $this->entities->flush();

        return Envelope::okay($book, 201);
    }

    #[Route('/{id}', methods: 'PUT')]
    public function update(string $id, Request $request): Response
    {
        $book = $this->find($id);
        $book->fill($this->input->read($request, partial: true));
        $this->entities->flush();

        return Envelope::okay($book);
    }

    #[Route('/{id}', methods: 'DELETE')]
    public function delete(string $id): Response
    {
        $this->entities->remove($this->find($id));
        $this->entities->flush();

        return new Response(status: 204);
    }

    private function find(string $id): Book
    {
        // PHP would read "1abc" as 1, and cannot hold a number longer than this.
        $book = preg_match('/^\d{1,18}$/D', $id) ? $this->entities->find(Book::class, (int) $id) : null;

        return $book ?? throw new NotFoundHttpException('The book could not be found.');
    }
}
