import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { methodNotAllowed } from 'hono/method-not-allowed';
import { authenticate, login } from './auth.js';
import books from './books.js';
import { ApiError, fail } from './errors.js';
import { limitRequests, negotiate } from './http.js';

const app = new Hono();

if (process.env.ACCESS_LOG !== 'off') app.use(logger());
app.use(limitRequests);
app.use(negotiate);
app.use(methodNotAllowed({ app, onMethodNotAllowed: (c) => fail(c, 'The method is not allowed.', 405) }));

app.get('/', (c) => {
  return c.json({
    status: 'okay',
    data: {
      message: 'Okay',
      language: 'JavaScript',
      framework: 'Hono',
      packages: ['Bun', 'Drizzle', 'Zod', 'hono-rate-limiter'],
    },
  });
});
app.post('/login', login);
app.get('/me', authenticate, (c) => {
  return c.json({ status: 'okay', data: { logged_in_as: c.get('username') } });
});
app.route('/', books);

app.notFound((c) => fail(c, 'The page could not be found.', 404));
app.onError((err, c) => {
  if (err instanceof ApiError) return fail(c, err.message, err.status, err.details);

  console.error(err);
  return fail(c, 'Something went wrong.', 500);
});

export default { port: Number(process.env.PORT ?? 3000), fetch: app.fetch };
