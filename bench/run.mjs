// Measures every API, one at a time, and writes web/data/benchmarks.json, or the file OUTPUT names.
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import os from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const root = new URL('..', import.meta.url).pathname;
const output = process.env.OUTPUT ?? `${root}web/data/benchmarks.json`;
const PROJECT = process.env.BENCH_PROJECT ?? 'api-playground-bench';
const PORT_OFFSET = Number(process.env.BENCH_PORT_OFFSET ?? 0);
const K6 = 'grafana/k6:1.4.0';
const settings = {
  connections: 32,
  seconds: Number(process.env.SECONDS_PER_RUN ?? 5),
  runs: Number(process.env.RUNS ?? 3),
  books: 100,
  cpus: 1,
  memoryMb: 512,
};
// Java and .NET compile busy code as they run, and Java is still speeding up after half a minute.
// So each API first gets a minute of mixed requests, then a moment of each kind before it is measured.
const FIRST_WARM_UP_SECONDS = Number(process.env.FIRST_WARM_UP_SECONDS ?? 60);
const WARM_UP_SECONDS = Number(process.env.WARM_UP_SECONDS ?? 5);
const STARTS = Number(process.env.STARTS ?? 3);
const IDLE_SECONDS = 3;
const RAMP_CLIENTS = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512];
const RAMP_WARM_UP_SECONDS = Number(process.env.RAMP_WARM_UP_SECONDS ?? 1);
const RAMP_SECONDS = Number(process.env.RAMP_SECONDS ?? 3);
const CORES = [1, 2, 4];
// Each number of cores means a restart, and so warming up from cold again. With one kind of request and one core,
// Java reaches full speed after about 40 seconds.
const CORES_WARM_UP_SECONDS = Number(process.env.CORES_WARM_UP_SECONDS ?? 45);
const CORES_SECONDS = Number(process.env.CORES_SECONDS ?? 8);

// Creating comes last because it grows the table the others read.
const scenarios = [
  { id: 'hello', name: 'Hello', description: 'GET / returns a fixed answer: the framework alone, with no database or token.' },
  { id: 'read', name: 'Read one', description: 'GET /books/{id} checks the token and finds one book.' },
  { id: 'list', name: 'List', description: `GET /books checks the token and returns all ${settings.books} books.` },
  { id: 'mixed', name: 'Mixed', description: '80% reading one book, 10% listing them all and 10% changing one.' },
  { id: 'wait', name: 'Wait', description: 'GET /wait asks a slow service, which takes 100 ms, and passes on its answer.' },
  { id: 'primes', name: 'Primes', description: 'GET /primes counts the primes below 100,000: the language itself, with little else.' },
  { id: 'stream', name: 'Stream', description: 'GET /stream sends 1,000 books, one at a time.' },
  { id: 'create', name: 'Create', description: 'POST /books checks the token, validates a book and saves it.' },
];
const goVersion = ['sh', '-c', 'strings /usr/local/bin/api | grep -m1 -oE "go1\\.[0-9.]+"'];
const allApis = {
  'go-gin': { hostPort: 4001, port: 3000, version: goVersion },
  'go-laravel': { hostPort: 4005, port: 3000, version: goVersion },
  'javascript-express': { hostPort: 4002, port: 3000, version: ['node', '--version'] },
  'php-laravel': { hostPort: 4004, port: 8080, version: ['php', '-r', 'echo "PHP ", PHP_VERSION;'] },
  'php-symfony': { hostPort: 4013, port: 8080, version: ['php', '-r', 'echo "PHP ", PHP_VERSION;'] },
  'python-flask': { hostPort: 4003, port: 3000, version: ['python', '--version'] },
  'rust-laravel': { hostPort: 4006, port: 3000, version: ['cat', '/etc/rust-version'] },
  'java-spring': { hostPort: 4007, port: 3000, version: ['sh', '-c', 'java --version | cut -d" " -f2 | head -1'] },
  'csharp-aspnet': { hostPort: 4008, port: 3000, version: ['sh', '-c', 'echo $ASPNET_VERSION'] },
  'ruby-rails': { hostPort: 4009, port: 3000, version: ['ruby', '-e', 'print "Ruby ", RUBY_VERSION'] },
  'elixir-phoenix': { hostPort: 4011, port: 3000, version: ['sh', '-c', 'echo "Elixir $(elixir --short-version)"'] },
  'javascript-hono': { hostPort: 4012, port: 3000, version: ['sh', '-c', 'echo "Bun $(bun --version)"'] },
  'python-fastapi': { hostPort: 4010, port: 3000, version: ['python', '--version'] },
};

const wanted = process.env.APIS?.split(',').map((id) => id.trim()).filter(Boolean) ?? Object.keys(allApis);
const unknown = wanted.filter((id) => !(id in allApis));
if (unknown.length || !wanted.length) throw new Error(`APIS must name some of ${Object.keys(allApis).join(', ')}.`);
const apis = Object.fromEntries(Object.entries(allApis).filter(([id]) => wanted.includes(id)));

const run = promisify(execFile);
// Interrupting the run stops whatever it is doing, and the last step below still takes the containers down.
const interrupted = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => interrupted.abort());

const command = async (args, options) => (await run('docker', args, { cwd: root, env, maxBuffer: 1e8, ...options })).stdout.trim();
const docker = (...args) => command(args, { signal: interrupted.signal });
const compose = (...args) => docker('compose', '-p', PROJECT, ...args);
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
const round = (value, places = 2) => Number(value.toFixed(places));
const container = (id) => `${PROJECT}-${id}-1`;

// Docker's CPU limit pauses an API for part of every tenth of a second, which would show up as slow requests.
// So the API has core 1 to itself, or cores 1 to 4 when it is given 4, and k6 has every core above those.
// The slow service has the last core. It is k6's too, but k6 has little to do while an API waits.
const FIRST_CORE = 1;
const cpuset = (count) => (count === 1 ? `${FIRST_CORE}` : `${FIRST_CORE}-${FIRST_CORE + count - 1}`);
const env = { ...process.env };
const machineCores = Number(await docker('info', '--format', '{{.NCPU}}'));
const NEEDED_CORES = FIRST_CORE + Math.max(...CORES) + 3;
if (machineCores < NEEDED_CORES) {
  throw new Error(`Docker has ${machineCores} cores, and a fair benchmark needs at least ${NEEDED_CORES}: up to ${Math.max(...CORES)} for the API, and the rest to send it requests.`);
}
Object.assign(env, {
  RATE_LIMIT: '1000000000', ACCESS_LOG: 'off', NGINX_ACCESS_LOG: '/dev/null', API_CPUS: '0', UPSTREAM_CPUSET: String(machineCores - 1),
});
for (const [id, { hostPort }] of Object.entries(apis)) {
  env[`${id.toUpperCase().replaceAll('-', '_')}_PORT`] = String(hostPort + PORT_OFFSET);
}

const url = (id) => `http://localhost:${apis[id].hostPort + PORT_OFFSET}`;

/** Starts a new container, with an empty database, and says how many milliseconds its first good answer took. */
async function start(id, count = 1) {
  Object.assign(env, { CORES: String(count), API_CPUSET: cpuset(count) });
  await docker('rm', '-fv', container(id));
  await compose('up', '--no-start', '--no-deps', id);
  const began = performance.now();
  await docker('start', container(id));
  while (performance.now() - began < 120_000) {
    try {
      const response = await fetch(url(id), { signal: AbortSignal.timeout(2000) });
      await response.arrayBuffer();
      if (response.ok) return performance.now() - began;
    } catch {
      // Not listening yet.
    }
    await sleep(10);
  }
  throw new Error(`${id} did not answer within two minutes of starting.`);
}

async function measureStartup(id) {
  const starts = [];
  const memory = [];
  for (let n = 0; n < STARTS; n++) {
    starts.push(await start(id));
    await sleep(IDLE_SECONDS * 1000);
    memory.push((await stats(id)).memoryMb);
  }
  // The files in the image. Docker's own size for an image can count them twice, compressed and not.
  const [{ SizeRootFs, SizeRw = 0 }] = JSON.parse(await docker('inspect', '--size', container(id)));
  return { firstAnswerMs: round(median(starts), 0), imageMb: round((SizeRootFs - SizeRw) / 1e6, 1), idleMemoryMb: round(median(memory), 1) };
}

async function prepare(id) {
  const login = await fetch(`${url(id)}/login`, { method: 'POST', headers: { Authorization: `Basic ${btoa('test:test')}` } });
  const token = (await login.json()).data.access_token;
  for (let n = 1; n <= settings.books; n++) {
    const response = await fetch(`${url(id)}/books`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: `Book ${n}`, author: `Author ${n}` }),
    });
    if (response.status !== 201) throw new Error(`Seeding failed with ${response.status}`);
  }
  return token;
}

async function load(id, token, scenario, seconds, { connections = settings.connections, apiCores = 1, eachSecond = '' } = {}) {
  const variables = {
    BASE_URL: `http://${id}:${apis[id].port}`, TOKEN: token, SCENARIO: scenario,
    BOOKS: settings.books, CONNECTIONS: connections, SECONDS: seconds, EACH_SECOND: eachSecond,
  };
  return JSON.parse(await docker(
    'run', '--rm', '--name', `${PROJECT}-k6`, '--cpuset-cpus', `${FIRST_CORE + apiCores}-${machineCores - 1}`,
    '--network', `${PROJECT}_default`, '-v', `${root}bench/scenario.js:/scenario.js:ro`, K6,
    'run', '--quiet', '--no-usage-report', ...Object.entries(variables).flatMap(([key, value]) => ['-e', `${key}=${value}`]), '/scenario.js',
  ));
}

async function stats(id) {
  const { CPUPerc, MemUsage } = JSON.parse(await docker('stats', '--no-stream', '--format', '{{json .}}', container(id)));
  const [, amount, unit] = MemUsage.match(/^([\d.]+)(\w+)/);
  return { cpuPercent: parseFloat(CPUPerc), memoryMb: Number(amount) * { KiB: 1 / 1024, MiB: 1, GiB: 1024 }[unit] };
}

async function loadAndStats(...options) {
  const [speed, used] = await Promise.all([load(...options), sleep(1500).then(() => stats(options[0]))]);
  return { ...speed, ...used };
}

async function measure(id, token, scenario) {
  await load(id, token, scenario, WARM_UP_SECONDS);
  const runs = [];
  for (let n = 0; n < settings.runs; n++) runs.push(await loadAndStats(id, token, scenario, settings.seconds));
  const middle = (key) => round(median(runs.map((result) => result[key])));
  return {
    rps: middle('rps'), p50: middle('p50'), p95: middle('p95'), p99: middle('p99'),
    errorRate: round(Math.max(...runs.map((result) => result.errorRate)), 5),
    memoryMb: middle('memoryMb'), cpuPercent: middle('cpuPercent'),
  };
}

async function measureRamp(id, token) {
  const steps = [];
  for (const connections of RAMP_CLIENTS) {
    await load(id, token, 'read', RAMP_WARM_UP_SECONDS, { connections });
    const { rps, p50, p99, errorRate } = await load(id, token, 'read', RAMP_SECONDS, { connections });
    steps.push({ rps: round(rps), p50: round(p50), p99: round(p99), errorRate: round(errorRate, 5) });
  }
  return steps;
}

async function measureScaling(id) {
  const steps = [];
  let clients;
  for (const apiCores of CORES) {
    await start(id, apiCores);
    const token = await prepare(id);
    await load(id, token, 'read', CORES_WARM_UP_SECONDS, { apiCores });
    const { rps, cpuPercent, errorRate } = await loadAndStats(id, token, 'read', CORES_SECONDS, { apiCores });
    steps.push({ rps: round(rps), cpuPercent: round(cpuPercent), errorRate: round(errorRate, 5) });
    if (cpuPercent < 80 * apiCores) console.warn(`  ${id} did not use all of its ${apiCores} cores.`);
    // Done here because the API is warm, its table is small, and no memory is measured after 512 clients.
    if (apiCores === 1) clients = await measureRamp(id, token);
  }
  return { cores: steps, ramp: clients };
}

const show = (id, what, result) => console.log(id.padEnd(18), what.padEnd(8), JSON.stringify(result));

const results = Object.fromEntries(scenarios.map(({ id }) => [id, {}]));
const versions = {};
const startup = {};
const warmUp = {};
const ramp = { clients: RAMP_CLIENTS, results: {} };
const cores = { cores: CORES, results: {} };

try {
  await compose('build', ...Object.keys(apis));
  await compose('up', '-d', '--wait', 'upstream');
  for (const id of Object.keys(apis)) {
    show(id, 'startup', startup[id] = await measureStartup(id));
    versions[id] = (await docker('exec', container(id), ...apis[id].version)).replace(/^(go|v|Python |PHP |rustc )|( \(.*)$/g, '');
    const token = await prepare(id);
    warmUp[id] = (await load(id, token, 'mixed', FIRST_WARM_UP_SECONDS, { eachSecond: 'yes' })).eachSecond;
    show(id, 'warm-up', warmUp[id]);
    for (const { id: scenario } of scenarios) {
      const result = await measure(id, token, scenario);
      results[scenario][id] = result;
      show(id, scenario, result);
      if (result.errorRate > 0) console.warn(`  ${id} returned errors, so treat this result with care.`);
      // An API that is waiting has little to do.
      if (scenario !== 'wait' && result.cpuPercent < 80) console.warn(`  ${id} was not kept busy, so something else set the pace.`);
    }
    const scaling = await measureScaling(id);
    show(id, 'cores', cores.results[id] = scaling.cores);
    show(id, 'ramp', ramp.results[id] = scaling.ramp);
    await docker('rm', '-fv', container(id));
  }

  await writeFile(output, `${JSON.stringify({
    measuredAt: new Date().toISOString(),
    machine: { cpu: os.cpus()[0].model, docker: await docker('version', '--format', '{{.Server.Version}}') },
    settings, scenarios, versions, results, startup, warmUp, ramp, cores,
  }, null, 2)}\n`);
  console.log(`Wrote ${output}`);
} finally {
  await command(['rm', '-f', `${PROJECT}-k6`]).catch(() => {});
  await command(['compose', '-p', PROJECT, 'down', '-v']);
}
