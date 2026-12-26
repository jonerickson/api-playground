// The contract in openapi.yaml, as tests. Run against any implementation:
//   BASE_URL=http://localhost:3001 node --test conformance/books.test.mjs
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { before, test } from 'node:test';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3001';
const BASIC = `Basic ${btoa('test:test')}`;
const SECRET = process.env.JWT_SECRET ?? 'playground-secret-change-me-please';
let token;

const base64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
function sign(claims, secret = SECRET, alg = 'HS256') {
  const content = `${base64({ alg, typ: 'JWT' })}.${base64(claims)}`;
  return `${content}.${createHmac(alg.replace('HS', 'sha'), secret).update(content).digest('base64url')}`;
}

async function call(method, path, { body, raw, headers = {}, auth = `Bearer ${token}` } = {}) {
  const response = await fetch(BASE_URL + path, {
    method,
    headers: {
      Accept: 'application/json',
      ...(auth && { Authorization: auth }),
      ...((body !== undefined || raw !== undefined) && { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
}

function assertError(response, status, message) {
  assert.equal(response.status, status);
  assert.deepEqual(response.body, { status: 'error', message });
}

async function createBook(body = { title: 'Dune', author: 'Frank Herbert' }) {
  const response = await call('POST', '/books', { body });
  assert.equal(response.status, 201);
  return response.body.data;
}

before(async () => {
  let response = await call('POST', '/login', { auth: BASIC });
  if (response.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, (Number(response.headers.get('retry-after')) + 1) * 1000));
    response = await call('POST', '/login', { auth: BASIC });
  }
  assert.equal(response.status, 200);
  assert.equal(response.body.data.type, 'bearer');
  assert.equal(response.body.data.expires_in, 3600);
  token = response.body.data.access_token;
});

test('describes itself without a token', async () => {
  const { status, body } = await call('GET', '/', { auth: null });
  assert.equal(status, 200);
  assert.equal(body.status, 'okay');
  assert.deepEqual(Object.keys(body.data).sort(), ['framework', 'language', 'message', 'packages']);
});

test('refuses bad credentials', async () => {
  assertError(await call('POST', '/login', { auth: null }), 401, 'Bad username or password.');
  assertError(await call('POST', '/login', { auth: `Basic ${btoa('test:nope')}` }), 401, 'Bad username or password.');
});

test('knows who is signed in', async () => {
  const { status, body } = await call('GET', '/me');
  assert.equal(status, 200);
  assert.deepEqual(body, { status: 'okay', data: { logged_in_as: 'test' } });
});

test('requires a valid token', async () => {
  const [header, payload] = token.split('.');
  const unsigned = `${btoa('{"alg":"none","typ":"JWT"}').replace(/=+$/, '')}.${payload}.`;
  for (const auth of [null, 'Bearer nonsense', `Bearer ${header}.${payload}.AAAA`, `Bearer ${unsigned}`]) {
    assertError(await call('GET', '/me', { auth }), 401, 'Unauthenticated.');
  }
  assertError(await call('GET', '/books/999999', { auth: null }), 401, 'Unauthenticated.');
});

test('checks who signed a token, how, and when it ends', async () => {
  const now = Math.floor(Date.now() / 1000);
  const valid = { sub: 'test', exp: now + 60 };
  assert.equal((await call('GET', '/me', { auth: `Bearer ${sign(valid)}` })).status, 200, 'a valid token was refused');
  const refused = {
    expired: sign({ ...valid, exp: now - 5 }),
    'without an end': sign({ sub: 'test' }),
    'signed with another secret': sign(valid, 'x'.repeat(40)),
    'signed with HS512': sign(valid, SECRET, 'HS512'),
  };
  for (const [name, bad] of Object.entries(refused)) {
    assert.equal((await call('GET', '/me', { auth: `Bearer ${bad}` })).status, 401, `a token ${name} was accepted`);
  }
});

test('reads authorization schemes in any case', async () => {
  assert.equal((await call('POST', '/login', { auth: BASIC.replace('Basic', 'basic') })).status, 200);
  assert.equal((await call('GET', '/me', { auth: `bearer ${token}` })).status, 200);
});

test('creates, reads, updates and deletes a book', async () => {
  const book = await createBook();
  assert.deepEqual(book, { id: book.id, title: 'Dune', author: 'Frank Herbert' });
  assert.equal(typeof book.id, 'number');

  assert.deepEqual((await call('GET', `/books/${book.id}`)).body, { status: 'okay', data: book });
  assert.deepEqual((await call('GET', '/books')).body.data.find(({ id }) => id === book.id), book);

  const updated = await call('PUT', `/books/${book.id}`, { body: { title: 'Dune Messiah' } });
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.body.data, { ...book, title: 'Dune Messiah' });

  const deleted = await call('DELETE', `/books/${book.id}`);
  assert.equal(deleted.status, 204);
  assert.equal(deleted.body, null);
  assertError(await call('GET', `/books/${book.id}`), 404, 'The book could not be found.');
});

test('trims text and ignores fields it does not know', async () => {
  const book = await createBook({ id: 424242, title: '  Emma ', author: 'Jane Austen', price: 5 });
  assert.notEqual(book.id, 424242);
  assert.deepEqual(book, { id: book.id, title: 'Emma', author: 'Jane Austen' });
  await call('DELETE', `/books/${book.id}`);

  const next = await createBook();
  assert.ok(next.id > book.id, 'a deleted id was used again');
  await call('DELETE', `/books/${next.id}`);
});

test('reports missing books and pages', async () => {
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const body = method === 'PUT' ? { title: 'x' } : undefined;
    assertError(await call(method, '/books/999999', { body }), 404, 'The book could not be found.');
  }
  assertError(await call('GET', '/nowhere'), 404, 'The page could not be found.');
  for (const id of ['abc', '-1', '1.0', '99999999999999999999999']) {
    assertError(await call('GET', `/books/${id}`), 404, 'The book could not be found.');
  }
  for (const path of ['/books/', '/books/1/pages', '/error']) {
    assertError(await call('GET', path), 404, 'The page could not be found.');
  }
  // What is wrong with the body does not matter when there is no book to change.
  assertError(await call('PUT', '/books/999999', { raw: '{"title":' }), 404, 'The book could not be found.');
});

test('refuses methods a page does not have', async () => {
  for (const [method, path] of [['PATCH', '/books'], ['DELETE', '/books'], ['POST', '/me'], ['PATCH', '/books/1']]) {
    assertError(await call(method, path), 405, 'The method is not allowed.');
  }
  const head = await call('HEAD', '/books');
  assert.equal(head.status, 200);
  assert.equal(head.body, null);
});

test('validates books', async () => {
  const cases = [
    [{}, ['author', 'title']],
    [[], ['author', 'title']],
    [{ title: 'x' }, ['author']],
    [{ title: '   ', author: 'x' }, ['title']],
    [{ title: 5, author: 'x' }, ['title']],
    [{ title: null, author: 'x' }, ['title']],
    [{ title: '\u00a0', author: 'x' }, ['title']],
    [{ title: 'é'.repeat(256), author: 'x' }, ['title']],
    [{ title: 'x'.repeat(200_000), author: 'x' }, ['title']],
  ];
  for (const [body, fields] of cases) {
    const response = await call('POST', '/books', { body });
    assert.equal(response.status, 422, JSON.stringify(body));
    assert.equal(response.body.message, 'The request validation failed.');
    assert.deepEqual(Object.keys(response.body.details).sort(), fields);
    for (const messages of Object.values(response.body.details)) assert.equal(typeof messages[0], 'string');
  }

  const book = await createBook({ title: 'é'.repeat(255), author: 'x' });
  assert.equal((await call('PUT', `/books/${book.id}`, { body: { title: '' } })).status, 422);
  assert.deepEqual((await call('PUT', `/books/${book.id}`, { body: {} })).body.data, book);
  await call('DELETE', `/books/${book.id}`);
});

test('only speaks JSON', async () => {
  assertError(await call('GET', '/', { headers: { Accept: 'text/html' } }), 406, 'This API only responds with application/json.');
  assert.equal((await call('GET', '/', { headers: { Accept: '*/*' } })).status, 200);
  assertError(
    await call('POST', '/books', { raw: 'title=x', headers: { 'Content-Type': 'text/plain' } }),
    415,
    'Request bodies must be application/json.',
  );
  const book = JSON.stringify({ title: 'Dune', author: 'Frank Herbert' });
  assertError(
    await call('POST', '/books', { raw: book, headers: { 'Content-Type': 'application/vnd.api+json' } }),
    415,
    'Request bodies must be application/json.',
  );
  assert.match((await call('GET', '/me', { auth: null })).headers.get('content-type'), /^application\/json/);
});

test('refuses bodies that are not valid JSON', async () => {
  const bodies = {
    'cut short': '{"title":',
    empty: '',
    'followed by something else': '{"title":"a","author":"b"} x',
    'with a value JSON does not have': '{"title":"a","author":"b","price":NaN}',
    'with half a character escaped': '{"title":"\\ud800","author":"b"}',
    'that is not UTF-8': Buffer.concat([Buffer.from('{"title":"'), Buffer.of(0xff), Buffer.from('","author":"b"}')]),
  };
  for (const [name, raw] of Object.entries(bodies)) {
    const response = await call('POST', '/books', { raw });
    assert.equal(response.status, 400, `a body ${name} got ${response.status}`);
    assert.equal(response.body.message, 'The request body is not valid JSON.');
  }
  assert.equal((await call('POST', '/books')).status, 400, 'no body at all');
});

test('asks the slow service without holding up others', async () => {
  assertError(await call('GET', '/wait', { auth: null }), 401, 'Unauthenticated.');
  const started = performance.now();
  const answers = await Promise.all([call('GET', '/wait'), call('GET', '/wait'), call('GET', '/wait')]);
  const elapsed = performance.now() - started;
  for (const { status, body } of answers) {
    assert.equal(status, 200);
    assert.deepEqual(body, { status: 'okay', data: { message: 'Worth the wait' } });
  }
  assert.ok(elapsed >= 95, `took ${elapsed} ms, so it did not ask the slow service`);
});

test('counts primes', async () => {
  assertError(await call('GET', '/primes', { auth: null }), 401, 'Unauthenticated.');
  const { status, body } = await call('GET', '/primes');
  assert.equal(status, 200);
  assert.deepEqual(body, { status: 'okay', data: { below: 100_000, count: 9592 } });
});

test('streams books one at a time', async () => {
  assertError(await call('GET', '/stream', { auth: null }), 401, 'Unauthenticated.');
  const headers = { Accept: 'application/json', Authorization: `Bearer ${token}` };
  const books = Array.from({ length: 1000 }, (_, n) => ({ id: n + 1, title: `Book ${n + 1}`, author: `Author ${n + 1}` }));
  const expected = books.map((book) => `${JSON.stringify(book)}\n`).join('');
  // A slow reader can find that a fast answer has all arrived, so one answer in pieces out of five is enough.
  let pieces = 0;
  for (let attempt = 0; attempt < 5 && pieces < 2; attempt++) {
    const response = await fetch(`${BASE_URL}/stream`, { headers });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^application\/x-ndjson/);
    assert.equal(response.headers.get('content-length'), null, 'the whole answer was ready before it was sent');
    let text = '';
    pieces = 0;
    for await (const piece of response.body.pipeThrough(new TextDecoderStream())) {
      text += piece;
      pieces++;
    }
    assert.equal(text, expected);
  }
  assert.ok(pieces > 1, 'everything arrived at once');

  const head = await call('HEAD', '/stream');
  assert.equal(head.status, 200);
  assert.equal(head.body, null);
});

test('answers many writes at once', async () => {
  // Far more than the threads and database connections any API has, when the rate limit is out of the way.
  const count = Number((await call('GET', '/')).headers.get('x-ratelimit-limit')) > 1000 ? 300 : 6;
  const books = await Promise.all(Array.from({ length: count }, (_, n) => createBook({ title: `Book ${n}`, author: 'x' })));
  assert.equal(new Set(books.map(({ id }) => id)).size, count);
  const deleted = await Promise.all(books.map(({ id }) => call('DELETE', `/books/${id}`)));
  assert.ok(deleted.every(({ status }) => status === 204));
});

// Last, because it uses up the minute's allowance. The tests before it must fit in that too.
test('limits each client', async (t) => {
  const { headers } = await call('GET', '/');
  const limit = Number(headers.get('x-ratelimit-limit'));
  assert.ok(limit > 0);
  assert.match(headers.get('x-ratelimit-remaining') ?? '', /^\d+$/);
  if (limit > 1000) return t.skip('the limit is raised for benchmarking');

  for (let sent = 0; sent <= limit; sent++) {
    // Claiming to be someone else must not help.
    const response = await call('GET', '/', { headers: { 'X-Forwarded-For': `10.0.0.${sent}` } });
    if (response.status === 200) continue;
    assertError(response, 429, 'Too many requests.');
    const wait = Number(response.headers.get('retry-after'));
    assert.ok(wait > 0 && wait <= 60, `told to wait ${wait} seconds`);
    assert.equal(response.headers.get('x-ratelimit-remaining'), '0');
    return;
  }
  assert.fail(`${limit + 1} requests in a row were all allowed`);
});
