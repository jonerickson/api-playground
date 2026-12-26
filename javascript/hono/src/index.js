import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { methodNotAllowed } from 'hono/method-not-allowed';
import { authenticate, login } from './auth.js';
import books from './books.js';
import { ApiError, fail } from './errors.js';
import { limitRequests, negotiate } from './http.js';
import work from './work.js';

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
app.route('/', work);

app.notFound((c) => fail(c, 'The page could not be found.', 404));
app.onError((err, c) => {
  if (err instanceof ApiError) return fail(c, err.message, err.status, err.details);

  console.error(err);
  return fail(c, 'Something went wrong.', 500);
});

const cores = Number(process.env.CORES ?? 1);
const workers = [];
let stopping = false;

// Importing the books has created the table by now, so the other processes find it there.
if (cores > 1 && !process.env.WORKER) {
  for (let i = 1; i < cores; i++) {
    workers.push(Bun.spawn({
      cmd: ['bun', import.meta.path],
      env: { ...process.env, WORKER: '1' },
      stdout: 'inherit',
      stderr: 'inherit',
      onExit: () => stopping || process.exit(1),
    }));
  }
}

const server = Bun.serve({ port: Number(process.env.PORT ?? 3000), reusePort: cores > 1, fetch: app.fetch });

// Finishes the requests under way first.
process.on('SIGTERM', async () => {
  stopping = true;
  for (const worker of workers) worker.kill();
  await Promise.all([server.stop(), ...workers.map((worker) => worker.exited)]);
  process.exit(0);
});
