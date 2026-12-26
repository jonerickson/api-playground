const express = require('express');
const { rateLimit } = require('express-rate-limit');
const logger = require('morgan');
const ApiError = require('./lib/apiError');
const { login, authenticate } = require('./middleware/auth');
const { negotiate, methodNotAllowed } = require('./middleware/http');
const books = require('./routes/books');
const work = require('./routes/work');

const app = express();
app.disable('x-powered-by');
app.enable('strict routing');

app.response.okay = function (data) {
  return this.json({ status: 'okay', data });
};

if (process.env.ACCESS_LOG !== 'off') app.use(logger('tiny'));
app.use(rateLimit({
  windowMs: 60_000,
  limit: Number(process.env.RATE_LIMIT ?? 100),
  legacyHeaders: true,
  handler: () => {
    throw new ApiError('Too many requests.', 429);
  },
}));
app.use(negotiate);

app.route('/')
  .get((req, res) => {
    res.okay({
      message: 'Okay',
      language: 'JavaScript',
      framework: 'Express',
      packages: ['Prisma', 'Zod', 'jsonwebtoken', 'express-rate-limit'],
    });
  })
  .all(methodNotAllowed);
app.route('/login').post(login).all(methodNotAllowed);
app.route('/me')
  .get(authenticate, (req, res) => res.okay({ logged_in_as: req.username }))
  .all(methodNotAllowed);
app.use(books);
app.use(work);

app.use(() => {
  throw new ApiError('The page could not be found.', 404);
});

app.use((err, req, res, next) => {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({ status: 'error', message: err.message, details: err.details });
  }

  console.error(err);
  res.status(500).json({ status: 'error', message: 'Something went wrong.' });
});

module.exports = app;
