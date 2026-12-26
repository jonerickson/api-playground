const { isUtf8 } = require('node:buffer');
const express = require('express');
const ApiError = require('../lib/apiError');

// Turns away clients that will not accept JSON, or that send anything else.
function negotiate(req, res, next) {
  if (!req.accepts('application/json')) {
    throw new ApiError('This API only responds with application/json.', 406);
  }

  const hasBody = req.headers['transfer-encoding'] || Number(req.headers['content-length']) > 0;
  if (hasBody && !req.is('application/json')) {
    throw new ApiError('Request bodies must be application/json.', 415);
  }

  next();
}

function methodNotAllowed() {
  throw new ApiError('The method is not allowed.', 405);
}

// JSON.parse lets through text that is not valid Unicode, which Prisma cannot store.
const parse = express.json({
  strict: false,
  limit: '2mb',
  verify: (req, res, body) => {
    if (body.length === 0 || !isUtf8(body)) throw new SyntaxError('The body is empty or not UTF-8');
  },
  reviver: (key, value) => {
    if (typeof value === 'string' && !value.isWellFormed()) throw new SyntaxError('The text is not valid Unicode');
    return value;
  },
});

function readJson(req, res, next) {
  parse(req, res, (err) => {
    const unreadable = err?.type === 'entity.parse.failed' || err?.type === 'entity.verify.failed';
    if (unreadable || (!err && req.body === undefined)) {
      return next(new ApiError('The request body is not valid JSON.', 400));
    }
    if (err?.type === 'entity.too.large') return next(new ApiError('The POST data is too large.', 413));
    next(err);
  });
}

module.exports = { negotiate, methodNotAllowed, readJson };
