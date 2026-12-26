import { Hono } from 'hono';
import { stream } from 'hono/streaming';
import { authenticate } from './auth.js';
import { ApiError } from './errors.js';

const PRIMES_BELOW = 100_000;
const STREAMED_BOOKS = 1000;
const WAIT_MS = 5000;

async function askSlowService() {
  try {
    const response = await fetch(process.env.UPSTREAM_URL, { redirect: 'error', signal: AbortSignal.timeout(WAIT_MS) });
    const { message } = await response.json();
    if (response.status === 200 && typeof message === 'string') return message;
  } catch {
    // Every kind of failure gets the same answer.
  }
  throw new ApiError('The slow service did not answer.', 502);
}

function countPrimes(below) {
  const marked = new Uint8Array(below);
  for (let i = 2; i * i < below; i++) {
    if (marked[i]) continue;
    for (let multiple = i * i; multiple < below; multiple += i) marked[multiple] = 1;
  }

  let count = 0;
  for (let i = 2; i < below; i++) {
    if (!marked[i]) count++;
  }
  return count;
}

const app = new Hono();

app.get('/wait', authenticate, async (c) => {
  return c.json({ status: 'okay', data: { message: await askSlowService() } });
});

app.get('/primes', authenticate, (c) => {
  return c.json({ status: 'okay', data: { below: PRIMES_BELOW, count: countPrimes(PRIMES_BELOW) } });
});

app.get('/stream', authenticate, (c) => {
  c.header('Content-Type', 'application/x-ndjson');
  return stream(c, async (body) => {
    for (let id = 1; id <= STREAMED_BOOKS && !body.aborted; id++) {
      await body.writeln(JSON.stringify({ id, title: `Book ${id}`, author: `Author ${id}` }));
      // Bun joins up lines written in the same turn, so take a new turn for each.
      await new Promise(setImmediate);
    }
  });
});

export default app;
