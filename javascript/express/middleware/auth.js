const jwt = require('jsonwebtoken');
const ApiError = require('../lib/apiError');

const TOKEN_LIFETIME = 3600;

function login(req, res) {
  const [scheme, encoded = ''] = (req.get('authorization') ?? '').split(' ');
  const credentials = Buffer.from(encoded, 'base64').toString();
  if (scheme.toLowerCase() !== 'basic' || credentials !== 'test:test') {
    throw new ApiError('Bad username or password.', 401);
  }

  res.okay({
    access_token: jwt.sign({}, process.env.JWT_SECRET, { subject: 'test', expiresIn: TOKEN_LIFETIME }),
    type: 'bearer',
    expires_in: TOKEN_LIFETIME,
  });
}

function authenticate(req, res, next) {
  const [, token] = (req.get('authorization') ?? '').match(/^Bearer (.+)$/i) ?? [];
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!claims.exp) throw new Error('The token never ends');
    req.username = claims.sub;
  } catch {
    throw new ApiError('Unauthenticated.', 401);
  }
  next();
}

module.exports = { login, authenticate };
