import { asc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { authenticate } from './auth.js';
import { db } from './database.js';
import { ApiError } from './errors.js';
import { readJson } from './http.js';
import { books } from './schema.js';

const text = z.string().trim().min(1).max(255);
const Book = z.object({ title: text, author: text });

function validate(schema, body) {
  const result = schema.safeParse(body === Object(body) && !Array.isArray(body) ? body : {});
  if (!result.success) {
    throw new ApiError('The request validation failed.', 422, z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}

function findBook(c) {
  const id = c.req.param('id');
  const book = /^\d{1,15}$/.test(id) && db.select().from(books).where(eq(books.id, Number(id))).get();
  if (!book) throw new ApiError('The book could not be found.', 404);
  return book;
}

const app = new Hono();

app.get('/books', authenticate, (c) => {
  return c.json({ status: 'okay', data: db.select().from(books).orderBy(asc(books.id)).all() });
});

app.post('/books', authenticate, async (c) => {
  const data = validate(Book, await readJson(c));
  return c.json({ status: 'okay', data: db.insert(books).values(data).returning().get() }, 201);
});

app.get('/books/:id', authenticate, (c) => {
  return c.json({ status: 'okay', data: findBook(c) });
});

app.put('/books/:id', authenticate, async (c) => {
  const book = findBook(c);
  const data = validate(Book.partial(), await readJson(c));
  // Drizzle refuses to change nothing.
  if (Object.keys(data).length > 0) db.update(books).set(data).where(eq(books.id, book.id)).run();
  return c.json({ status: 'okay', data: { ...book, ...data } });
});

app.delete('/books/:id', authenticate, (c) => {
  db.delete(books).where(eq(books.id, findBook(c).id)).run();
  return c.body(null, 204);
});

export default app;
