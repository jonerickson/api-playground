// Puts every API through trouble, one at a time, and writes web/data/stress.json, or the file OUTPUT names.
//   node conformance/stress.mjs
//   APIS=go-gin,java-spring OUTPUT=/tmp/stress.json node conformance/stress.mjs
// Needs Docker and Node 20 or later. It starts the APIs itself, on ports of their own, and takes them down again.
//
// The rules are the same for every API, and the same three words mean the same thing in every case:
//   coped   a clear answer, and still working afterwards
//   odd     still working afterwards, but the answer was wrong, late or missing
//   failed  crashed, hung or lost work
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { isDeepStrictEqual, promisify } from 'node:util';

const root = new URL('..', import.meta.url).pathname;
const output = process.env.OUTPUT ?? `${root}web/data/stress.json`;
const PROJECT = process.env.STRESS_PROJECT ?? 'api-playground-stress';

// An answer that takes longer than this counts as no answer.
const HUNG_SECONDS = 10;
// While others cause trouble, an ordinary request should still be answered in this time.
const PROMPT_MS = 1000;
const START_SECONDS = 90;
// Docker waits this long after asking a container to stop, then kills it.
const STOP_SECONDS = 10;
const MB = 1024 * 1024;
const LARGEST_ANSWER = 64 * MB;

const env = { ...process.env, RATE_LIMIT: '1000000000', ACCESS_LOG: 'off', NGINX_ACCESS_LOG: '/dev/null' };
const interrupted = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => interrupted.abort());

const run = promisify(execFile);
const command = async (args, options) => (await run('docker', args, { cwd: root, env, maxBuffer: 1e8, timeout: 120_000, ...options })).stdout.trim();
const docker = (...args) => command(args, { signal: interrupted.signal });
const compose = (...args) => docker('compose', '-p', PROJECT, ...args);
const container = (id) => `${PROJECT}-${id}-1`;
const UPSTREAM = container('upstream');

const all = (await docker('compose', 'config', '--services')).split('\n').filter((id) => id !== 'web' && id !== 'upstream').sort();
const ids = process.env.APIS?.split(',').map((id) => id.trim()).filter(Boolean) ?? all;
if (!ids.length || ids.some((id) => !all.includes(id))) throw new Error(`APIS must name some of ${all.join(', ')}.`);
// Docker picks a free port, so nothing else on the machine is in the way.
for (const id of all) env[`${id.toUpperCase().replaceAll('-', '_')}_PORT`] = '0';

const count = (number, thing) => `${number.toLocaleString('en')} ${thing}${number === 1 ? '' : 's'}`;
const time = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
const coped = (note) => ({ outcome: 'coped', note });
const odd = (note) => ({ outcome: 'odd', note });
const failed = (note) => ({ outcome: 'failed', note });

/** Sends one request. Never throws: without an answer, `status` is missing and `note` says why. */
function ask(api, method, path, { headers, body, seconds = HUNG_SECONDS } = {}) {
  const began = performance.now();
  return new Promise((resolve) => {
    let request;
    const finish = (answer) => {
      clearTimeout(timer);
      const ms = performance.now() - began;
      resolve({ ms, note: answer.status ? `${answer.status} in ${time(ms)}` : answer.hung ? `no answer in ${seconds} s` : 'closed the connection without an answer', ...answer });
      request.destroy();
    };
    const timer = setTimeout(() => finish({ hung: true }), seconds * 1000);
    request = http.request({
      host: '127.0.0.1', port: api.port, method, path, agent: false,
      headers: {
        Accept: 'application/json', Authorization: `Bearer ${api.token}`,
        ...(body !== undefined && { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }),
        ...headers,
      },
    });
    request.on('error', () => finish({}));
    request.on('response', (response) => {
      const chunks = [];
      let size = 0;
      response.on('data', (chunk) => {
        size += chunk.length;
        if (size > LARGEST_ANSWER) finish({});
        else chunks.push(chunk);
      });
      response.on('error', () => finish({}));
      response.on('end', () => {
        let json;
        try { json = JSON.parse(Buffer.concat(chunks)); } catch { /* Left undefined. */ }
        finish({ status: response.statusCode, json });
      });
    });
    request.end(body);
  });
}

const isError = ({ status, json }, wanted, message) => status === wanted && isDeepStrictEqual(json, { status: 'error', message });

/** For trouble whose answer the contract spells out. */
function exactly(answer, status, message) {
  if (answer.hung) return failed(answer.note);
  if (isError(answer, status, message)) return coped(answer.note);
  if (!answer.status) return { ...odd(answer.note), closed: true };
  return odd(answer.status === status ? `${answer.note}, with the wrong message` : answer.note);
}

/** For trouble the contract does not mention: any answer that blames the request will do. */
function refused(answer) {
  if (answer.hung) return failed(answer.note);
  if (!answer.status) return { ...odd(answer.note), closed: true };
  return answer.status >= 400 && answer.status < 500 ? coped(answer.note) : odd(answer.note);
}

async function waitUntilReady(api) {
  const began = performance.now();
  while (performance.now() - began < START_SECONDS * 1000) {
    // Docker chooses another port whenever the container starts.
    const address = await docker('port', container(api.id)).catch(() => '');
    api.port = Number(address.match(/:(\d+)$/m)?.[1]);
    if (api.port && (await ask(api, 'GET', '/', { seconds: 2 })).status === 200) return true;
    await sleep(100);
  }
  return false;
}

/** A new container, so that no case suffers for the one before it. */
async function fresh(id) {
  await compose('up', '-d', '--force-recreate', '-V', '--no-deps', '--no-build', '-t', '0', id);
  const api = { id, token: '' };
  if (!(await waitUntilReady(api))) throw new Error(`${id} did not start.`);
  const login = await ask(api, 'POST', '/login', { headers: { Authorization: `Basic ${btoa('test:test')}` } });
  api.token = login.json?.data?.access_token;
  if (!api.token) throw new Error(`${id} did not let us sign in: ${login.note}`);
  return api;
}

/** What is wrong with an API that should be working, or nothing. */
async function trouble(api) {
  const state = JSON.parse(await docker('inspect', '--format', '{{json .State}}', container(api.id)));
  if (!state.Running) return state.OOMKilled ? 'ran out of memory and crashed' : 'crashed';
  // Linux may kill one of several processes, which the others hide by starting a new one.
  const kills = await docker('exec', container(api.id), 'cat', '/sys/fs/cgroup/memory.events');
  if (Number(kills.match(/^oom_kill (\d+)/m)?.[1]) > 0) return 'lost a process for running out of memory';
  const answer = await ask(api, 'GET', '/books');
  if (answer.status !== 200) return `was broken afterwards: ${answer.note}`;
}

/** The API's own processes, leaving out the health check and this look at them. */
async function processes(api) {
  const text = await docker('exec', container(api.id), 'sh', '-c', 'grep . /proc/[0-9]*/comm 2>/dev/null || true');
  return text.split('\n').filter((line) => !/:(sh|grep|wget|curl|runc.*)$/.test(line));
}

/** Memory in use, as Docker counts it, and connections open, whether to clients or to other services. */
async function held(api) {
  const text = await docker('exec', container(api.id), 'sh', '-c', 'cd /sys/fs/cgroup; cat memory.current; grep ^inactive_file memory.stat; cat /proc/net/tcp /proc/net/tcp6');
  const [current, inactive, ...lines] = text.split('\n');
  const LISTENING = '0A';
  const FINISHED = '06';
  const states = lines.map((line) => line.trim().split(/\s+/)[3]).filter((state) => /^[0-9A-F]{2}$/.test(state));
  return {
    mb: (Number(current) - Number(inactive.split(' ')[1])) / MB,
    connections: states.filter((state) => state !== LISTENING && state !== FINISHED).length,
  };
}

/** Runs `start` for each of a crowd of clients, 50 at a time: a Mac turns some away when more than 128 connect at once. */
const crowd = (size, start) => Promise.all(Array.from({ length: size }, async (_, n) => {
  await sleep(Math.floor(n / 50) * 10);
  return start();
}));

/** Starts a request and hangs up: on a stream once it has begun, or after `ms`. If it never got that far, says why. */
function hangUp(api, path, ms) {
  return new Promise((resolve) => {
    let request;
    const finish = (problem) => { clearTimeout(timer); resolve(problem); request.destroy(); };
    const timer = setTimeout(() => finish(ms === undefined && 'no answer'), ms ?? HUNG_SECONDS * 1000);
    request = http.get({ host: '127.0.0.1', port: api.port, path, agent: false, headers: { Accept: 'application/json', Authorization: `Bearer ${api.token}` } });
    request.on('error', () => finish('connection closed'));
    request.on('response', (response) => {
      response.on('error', () => {});
      if (response.statusCode !== 200) finish(`answered ${response.statusCode}`);
      else if (ms === undefined) response.once('data', () => finish());
    });
  });
}

const cases = [
  {
    id: 'broken-json', name: 'Broken JSON', description: 'A book whose JSON stops halfway should get a 400 that says so.',
    run: async (api) => exactly(await ask(api, 'POST', '/books', { body: '{"title":"Dune","author":' }), 400, 'The request body is not valid JSON.'),
  },
  {
    id: 'wrong-type', name: 'Wrong content type', description: 'A book sent as plain text should get a 415.',
    run: async (api) => exactly(
      await ask(api, 'POST', '/books', { body: '{"title":"Dune","author":"Frank Herbert"}', headers: { 'Content-Type': 'text/plain' } }),
      415, 'Request bodies must be application/json.',
    ),
  },
  {
    id: 'altered-token', name: 'Altered token', description: 'A token changed to name someone else, with its old signature, should get a 401.',
    run: async (api) => {
      const [header, payload, signature] = api.token.split('.');
      const claims = { ...JSON.parse(Buffer.from(payload, 'base64url')), sub: 'admin' };
      const altered = [header, Buffer.from(JSON.stringify(claims)).toString('base64url'), signature].join('.');
      return exactly(await ask(api, 'GET', '/me', { headers: { Authorization: `Bearer ${altered}` } }), 401, 'Unauthenticated.');
    },
  },
  {
    id: 'large-body', name: 'Huge request', description: 'A book with a 20 MB title should be refused, and leave the API working.',
    run: async (api) => refused(await ask(api, 'POST', '/books', { body: `{"title":"${'x'.repeat(20 * MB)}","author":"x"}` })),
  },
  {
    id: 'deep-json', name: 'Deep JSON', description: 'A title of lists inside lists, 100,000 deep, should be refused, and leave the API working.',
    run: async (api) => refused(await ask(api, 'POST', '/books', { body: `{"title":${'['.repeat(100_000)}${']'.repeat(100_000)},"author":"x"}` })),
  },
  {
    id: 'slow-clients', name: 'Stalled clients', description: 'While 500 clients each send half a request and stop, another client should still be answered within a second.',
    async run(api) {
      const half = `POST /books HTTP/1.1\r\nHost: localhost\r\nAccept: application/json\r\nAuthorization: Bearer ${api.token}\r\nContent-Type: application/json\r\nContent-Length: 40\r\n\r\n{"title":"Dune",`;
      const clients = [];
      let connected = 0;
      try {
        await crowd(500, () => {
          const client = net.connect(api.port, '127.0.0.1', () => { connected++; client.write(half); });
          client.on('error', () => {});
          client.resume();
          clients.push(client);
        });
        await sleep(2000);
        const answers = [];
        for (let n = 0; n < 5; n++) {
          answers.push(await ask(api, 'GET', '/books'));
          if (answers.at(-1).hung) break;
        }
        const others = connected === 500 ? '' : `, with only ${connected} stalled`;
        const bad = answers.find(({ status }) => status !== 200);
        if (bad) return bad.hung ? failed(`${bad.note}${others}`) : odd(`${bad.note}${others}`);
        const slowest = Math.max(...answers.map(({ ms }) => ms));
        return (slowest <= PROMPT_MS && !others ? coped : odd)(`answered in ${time(slowest)} at worst${others}`);
      } finally {
        for (const client of clients) client.destroy();
      }
    },
  },
  {
    id: 'hang-ups', name: 'Clients that hang up', description: 'After 200 clients hang up partway through a stream and 200 through a wait, five times over, memory and connections should not keep growing.',
    async run(api) {
      // Pools fill and heaps settle at first: Java's took three of ten rounds. So the first two rounds are not counted,
      // and only what then grows in both of the steps between the last three is a leak.
      const ROUNDS = 5;
      const UNCOUNTED = 2;
      const LEAK_MB = 10;
      const LEAK_CONNECTIONS = 50;
      const rounds = [];
      const problems = [];
      for (let round = 0; round < ROUNDS; round++) {
        problems.push(...(await crowd(200, () => hangUp(api, '/stream'))).filter(Boolean));
        await crowd(200, () => hangUp(api, '/wait', 50));
        await sleep(6000);
        if (round >= UNCOUNTED) rounds.push(await held(api));
      }
      const grew = (key, least) => rounds[1][key] - rounds[0][key] > least && rounds[2][key] - rounds[1][key] > least;
      const figures = (key) => `${Math.round(rounds[0][key])} to ${Math.round(rounds[2][key])}`;
      const note = `memory went from ${figures('mb')} MB, open connections from ${figures('connections')}`;
      if (problems.length) return odd(`${problems.length} of ${ROUNDS * 200} streams did not start (${problems[0]}); ${note}`);
      return (grew('mb', LEAK_MB) || grew('connections', LEAK_CONNECTIONS) ? odd : coped)(note);
    },
  },
  {
    id: 'upstream-down', name: 'Slow service gone', description: 'With the slow service stopped, asking for it should get a 502, and other requests should work as usual.',
    async run(api) {
      await docker('kill', UPSTREAM);
      try {
        const waits = Array.from({ length: 5 }, () => ask(api, 'GET', '/wait'));
        const other = await ask(api, 'GET', '/books');
        const answers = await Promise.all(waits);
        const hung = [other, ...answers].find((answer) => answer.hung);
        if (hung) return failed(hung.note);
        const wrong = answers.find((answer) => !isError(answer, 502, 'The slow service did not answer.'));
        const slowest = Math.max(...answers.map(({ ms }) => ms));
        const note = `${wrong ? wrong.note : `502 in ${time(slowest)}`}, others ${other.note}`;
        return (!wrong && other.status === 200 && other.ms <= PROMPT_MS ? coped : odd)(note);
      } finally {
        await startUpstream();
      }
    },
  },
  {
    id: 'stop', name: 'Told to stop', description: 'Told to stop with 20 requests under way, an API should finish them and then exit, before Docker kills it after 10 seconds.',
    ends: true,
    async run(api) {
      // Freezing the slow service holds the requests open until the API has certainly been told to stop.
      await docker('pause', UPSTREAM);
      let waits;
      let stopping;
      try {
        waits = Array.from({ length: 20 }, () => ask(api, 'GET', '/wait', { seconds: STOP_SECONDS + 5 }));
        await sleep(500);
        const began = performance.now();
        stopping = docker('stop', '-t', String(STOP_SECONDS), container(api.id)).then(() => performance.now() - began);
        // Handled below, but not until the slow service is running again.
        stopping.catch(() => {});
        await sleep(500);
      } finally {
        await docker('unpause', UPSTREAM);
      }
      const finished = (await Promise.all(waits)).filter(({ status }) => status === 200).length;
      const took = await stopping;
      const KILLED = 137;
      const killed = Number(await docker('inspect', '--format', '{{.State.ExitCode}}', container(api.id))) === KILLED;
      const note = `finished ${finished} of 20, ${killed ? 'then had to be killed' : `exited in ${time(took)}`}`;
      if (finished === 20 && !killed) return coped(note);
      return (finished < 20 && killed ? failed : odd)(note);
    },
  },
  {
    id: 'kill', name: 'Killed while saving', description: 'Killed without warning while saving books, then started again, an API should still have every book it said it saved.',
    async run(api) {
      const saved = new Map();
      let killed = false;
      const writers = Array.from({ length: 8 }, async (_, writer) => {
        for (let n = 0; !killed; n++) {
          const title = `Book ${writer}.${n}`;
          const { status, json } = await ask(api, 'POST', '/books', { body: JSON.stringify({ title, author: 'x' }) });
          if (status === 201) saved.set(json?.data?.id, title);
          else if (!killed) await sleep(10);
        }
      });
      await sleep(1000);
      try {
        await docker('kill', container(api.id));
      } finally {
        killed = true;
        await Promise.all(writers);
      }
      if (!saved.size) return failed('saved nothing in a second');
      await docker('start', container(api.id));
      if (!(await waitUntilReady(api))) return failed(`did not start again in ${START_SECONDS} s`);
      const { status, json, note } = await ask(api, 'GET', '/books', { seconds: 30 });
      if (status !== 200 || !Array.isArray(json?.data)) return failed(`could not list its books: ${note}`);
      const kept = new Map(json.data.map(({ id, title }) => [id, title]));
      const lost = [...saved].filter(([id, title]) => kept.get(id) !== title).length;
      return lost ? failed(`lost ${lost.toLocaleString('en')} of ${count(saved.size, 'book')}`) : coped(`kept all ${count(saved.size, 'book')}`);
    },
  },
];

const startUpstream = () => compose('up', '-d', '--wait', 'upstream');

/** Runs one case on a new container, then checks that the API came through it. */
async function judge(id, { run: attempt, ends }) {
  const api = await fresh(id);
  const before = await processes(api);
  const { closed, ...result } = await attempt(api);
  const wrong = !ends && (await trouble(api));
  if (wrong) return failed(`${result.note}, then ${wrong}`);
  // A server with several processes can lose one and start another, along with whatever else it was doing.
  if (closed) {
    const after = await processes(api);
    if (before.some((process) => !after.includes(process))) return failed('a process crashed without answering, and was replaced');
  }
  return result;
}

const results = {};
try {
  await startUpstream();
  for (const id of ids) {
    await command(['compose', '-p', PROJECT, 'build', id], { signal: interrupted.signal, timeout: 1_800_000 });
    results[id] = {};
    for (const trial of cases) {
      const result = await judge(id, trial);
      results[id][trial.id] = result;
      console.log(id.padEnd(18), trial.id.padEnd(14), result.outcome.padEnd(7), result.note);
    }
    await docker('rm', '-fv', container(id));
  }
  await writeFile(output, `${JSON.stringify({
    measuredAt: new Date().toISOString(),
    cases: cases.map(({ id, name, description }) => ({ id, name, description })),
    results,
  }, null, 2)}\n`);
  console.log(`Wrote ${output}`);
} finally {
  // A frozen container cannot be stopped.
  await command(['unpause', UPSTREAM]).catch(() => {});
  await command(['compose', '-p', PROJECT, 'down', '-v', '-t', '0']);
}
