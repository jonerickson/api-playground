const express = require('express');
const ApiError = require('../lib/apiError');
const { authenticate } = require('../middleware/auth');
const { methodNotAllowed } = require('../middleware/http');

const PRIMES_BELOW = 100_000;
const STREAMED_BOOKS = 1000;
const WAIT_MS = 5000;

const router = express.Router({ strict: true });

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

router.route('/wait')
  .get(authenticate, async (req, res) => {
    res.okay({ message: await askSlowService() });
  })
  .all(methodNotAllowed);

router.route('/primes')
  .get(authenticate, (req, res) => {
    res.okay({ below: PRIMES_BELOW, count: countPrimes(PRIMES_BELOW) });
  })
  .all(methodNotAllowed);

router.route('/stream')
  .get(authenticate, async (req, res) => {
    res.type('application/x-ndjson');
    for (let id = 1; id <= STREAMED_BOOKS && !res.destroyed; id++) {
      const line = `${JSON.stringify({ id, title: `Book ${id}`, author: `Author ${id}` })}\n`;
      // Node joins up writes made in the same turn, so wait until each has gone.
      await new Promise((resolve) => res.write(line, resolve));
    }
    res.end();
  })
  .all(methodNotAllowed);

module.exports = router;
