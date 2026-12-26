import { rateLimiter } from 'hono-rate-limiter';
import { ApiError, fail } from './errors.js';

const WINDOW = 60_000;

const showLimit = (c) => {
  const { limit, remaining } = c.get('rateLimit');
  c.header('X-RateLimit-Limit', String(limit));
  c.header('X-RateLimit-Remaining', String(remaining));
};

export const limitRequests = rateLimiter({
  windowMs: WINDOW,
  limit: Number(process.env.RATE_LIMIT ?? 100),
  standardHeaders: false,
  // Bun passes its server along with each request, and that is what c.env holds.
  keyGenerator: (c) => c.env.requestIP(c.req.raw).address,
  handler: (c) => {
    showLimit(c);
    c.header('Retry-After', String(Math.max(Math.ceil((c.get('rateLimit').resetTime - Date.now()) / 1000), 1)));
    return fail(c, 'Too many requests.', 429);
  },
});

const mediaType = (value) => value.split(';')[0].trim().toLowerCase();

// Turns away clients that will not accept JSON, or that send anything else.
export async function negotiate(c, next) {
  showLimit(c);

  const accepted = (c.req.header('Accept') || '*/*').split(',').map(mediaType);
  if (!accepted.some((type) => ['*/*', 'application/*', 'application/json'].includes(type))) {
    throw new ApiError('This API only responds with application/json.', 406);
  }

  const hasBody = c.req.header('Transfer-Encoding') || Number(c.req.header('Content-Length')) > 0;
  if (hasBody && mediaType(c.req.header('Content-Type') ?? '') !== 'application/json') {
    throw new ApiError('Request bodies must be application/json.', 415);
  }

  await next();
}

const utf8 = new TextDecoder('utf-8', { fatal: true });

// c.req.json() lets through text that is not valid Unicode, which SQLite cannot store.
export async function readJson(c) {
  try {
    return JSON.parse(utf8.decode(await c.req.arrayBuffer()), (key, value) => {
      if (typeof value === 'string' && !value.isWellFormed()) throw new SyntaxError('The text is not valid Unicode');
      return value;
    });
  } catch {
    throw new ApiError('The request body is not valid JSON.', 400);
  }
}
