const express = require('express');
const { z } = require('zod');
const { PrismaClient } = require('../generated/prisma');
const ApiError = require('../lib/apiError');
const { authenticate } = require('../middleware/auth');
const { methodNotAllowed, readJson } = require('../middleware/http');

const router = express.Router({ strict: true });
const prisma = new PrismaClient();
// synchronous belongs to a connection, so DATABASE_URL must keep connection_limit=1.
const ready = prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL')
  .then(() => prisma.$queryRawUnsafe('PRAGMA synchronous = NORMAL'));

const text = z.string().trim().min(1).max(255);
const Book = z.object({ title: text, author: text });

function validate(schema, body) {
  const result = schema.safeParse(body === Object(body) && !Array.isArray(body) ? body : {});
  if (!result.success) {
    throw new ApiError('The request validation failed.', 422, z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}

async function findBook(req, res, next) {
  const id = /^\d{1,15}$/.test(req.params.id) ? Number(req.params.id) : 0;
  // Prisma's Int is 32-bit and throws on anything larger.
  req.book = id <= 0x7fffffff ? await prisma.books.findUnique({ where: { id } }) : null;
  if (!req.book) throw new ApiError('The book could not be found.', 404);
  next();
}

router.use('/books', authenticate, async (req, res, next) => {
  await ready;
  next();
});

router.route('/books')
  .get(async (req, res) => {
    res.okay(await prisma.books.findMany({ orderBy: { id: 'asc' } }));
  })
  .post(readJson, async (req, res) => {
    res.status(201).okay(await prisma.books.create({ data: validate(Book, req.body) }));
  })
  .all(methodNotAllowed);

router.route('/books/:id')
  .get(findBook, (req, res) => {
    res.okay(req.book);
  })
  .put(findBook, readJson, async (req, res) => {
    const data = validate(Book.partial(), req.body);
    res.okay(await prisma.books.update({ where: { id: req.book.id }, data }));
  })
  .delete(findBook, async (req, res) => {
    await prisma.books.delete({ where: { id: req.book.id } });
    res.status(204).end();
  })
  .all(methodNotAllowed);

module.exports = router;
