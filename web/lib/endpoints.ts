export type Endpoint = {
  label: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  body?: object;
  /** The answers openapi.yaml allows, other than those that any request can get. */
  answers: { status: number; when: string }[];
};

const signedOut = { status: 401, when: "Nobody is signed in" };
const noBook = { status: 404, when: "No book has that number" };
const badJson = { status: 400, when: "The body is not JSON" };
const invalid = { status: 422, when: "A field is not valid" };

/** Any request can get this one. */
export const tooMany = { status: 429, when: "Too many requests this minute" };

export const endpoints: Endpoint[] = [
  {
    label: "List books",
    method: "GET",
    path: "/books",
    answers: [{ status: 200, when: "Every book, oldest first" }, signedOut],
  },
  {
    label: "Read a book",
    method: "GET",
    path: "/books/{id}",
    answers: [{ status: 200, when: "The book" }, signedOut, noBook],
  },
  {
    label: "Add a book",
    method: "POST",
    path: "/books",
    body: { title: "Dune", author: "Frank Herbert" },
    answers: [{ status: 201, when: "The new book" }, badJson, signedOut, invalid],
  },
  {
    label: "Change a book",
    method: "PUT",
    path: "/books/{id}",
    body: { title: "Dune Messiah" },
    answers: [{ status: 200, when: "The changed book" }, badJson, signedOut, noBook, invalid],
  },
  {
    label: "Delete a book",
    method: "DELETE",
    path: "/books/{id}",
    answers: [{ status: 204, when: "Deleted, with no body" }, signedOut, noBook],
  },
  {
    label: "Ask a slow service",
    method: "GET",
    path: "/wait",
    answers: [
      { status: 200, when: "What the slow service said" },
      signedOut,
      { status: 502, when: "The slow service did not answer" },
    ],
  },
  {
    label: "Count primes",
    method: "GET",
    path: "/primes",
    answers: [{ status: 200, when: "How many are below 100,000" }, signedOut],
  },
  {
    label: "Stream books",
    method: "GET",
    path: "/stream",
    answers: [{ status: 200, when: "1,000 books, one at a time" }, signedOut],
  },
  {
    label: "Who is signed in",
    method: "GET",
    path: "/me",
    answers: [{ status: 200, when: "The username" }, signedOut],
  },
  {
    label: "About this API",
    method: "GET",
    path: "/",
    answers: [{ status: 200, when: "What it is built with" }],
  },
];
