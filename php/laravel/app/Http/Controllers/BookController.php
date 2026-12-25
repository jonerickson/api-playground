<?php

namespace App\Http\Controllers;

use App\Http\Requests\BookRequest;
use App\Http\Resources\BookResource;
use App\Models\Book;

class BookController extends Controller
{
    public function index()
    {
        return BookResource::collection(Book::orderBy('id')->get());
    }

    public function show(Book $book)
    {
        return BookResource::make($book);
    }

    public function store(BookRequest $request)
    {
        $book = Book::create($request->validated());

        return BookResource::make($book);
    }

    public function update(BookRequest $request, Book $book)
    {
        $book->update($request->validated());

        return BookResource::make($book);
    }

    public function destroy(Book $book)
    {
        $book->delete();

        return response()->noContent();
    }
}
