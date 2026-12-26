import { sign, verify } from 'hono/jwt';
import { auth as basicAuth } from 'hono/utils/basic-auth';
import { ApiError } from './errors.js';

const LIFETIME = 60 * 60;
const secret = process.env.JWT_SECRET;

export async function login(c) {
  const credentials = basicAuth(c.req.raw);
  if (credentials?.username !== 'test' || credentials.password !== 'test') {
    throw new ApiError('Bad username or password.', 401);
  }

  const exp = Math.floor(Date.now() / 1000) + LIFETIME;
  const token = await sign({ sub: credentials.username, exp }, secret, 'HS256');
  return c.json({ status: 'okay', data: { access_token: token, type: 'bearer', expires_in: LIFETIME } });
}

export async function authenticate(c, next) {
  const [, token = ''] = c.req.header('Authorization')?.match(/^Bearer (.+)$/i) ?? [];
  const claims = await verify(token, secret, 'HS256').catch(() => null);
  if (!claims?.exp) throw new ApiError('Unauthenticated.', 401);

  c.set('username', claims.sub);
  await next();
}
