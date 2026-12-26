// Measures every API, one at a time, and writes web/data/benchmarks.json, or the file OUTPUT names.
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import os from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const root = new URL('..', import.meta.url).pathname;
const output = process.env.OUTPUT ?? `${root}web/data/benchmarks.json`;
const PROJECT = 'api-playground-bench';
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
const FIRST_WARM_UP_SECONDS = 60;
const WARM_UP_SECONDS = 5;

// Creating comes last because it grows the table the others read.
const scenarios = [
  { id: 'hello', name: 'Hello', description: 'GET / returns a fixed answer: the framework alone, with no database or token.' },
  { id: 'read', name: 'Read one', description: 'GET /books/{id} checks the token and finds one book.' },
  { id: 'list', name: 'List', description: `GET /books checks the token and returns all ${settings.books} books.` },
  { id: 'mixed', name: 'Mixed', description: '80% reading one book, 10% listing them all and 10% changing one.' },
  { id: 'create', name: 'Create', description: 'POST /books checks the token, validates a book and saves it.' },
];
const goVersion = ['sh', '-c', 'strings /usr/local/bin/api | grep -m1 -oE "go1\\.[0-9.]+"'];
const apis = {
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

const run = promisify(execFile);
// Docker's CPU limit pauses an API for part of every tenth of a second, which would show up as slow requests.
// So the API has core 1 to itself, and k6 has every core from 2 up.
const API_CORE = '1';
const env = {
  ...process.env, RATE_LIMIT: '1000000000', ACCESS_LOG: 'off', NGINX_ACCESS_LOG: '/dev/null', API_CPUS: '0', API_CPUSET: API_CORE,
};
for (const [id, { hostPort }] of Object.entries(apis)) env[`${id.toUpperCase().replaceAll('-', '_')}_PORT`] = String(hostPort);

const docker = async (...args) => (await run('docker', args, { cwd: root, env, maxBuffer: 1e8 })).stdout.trim();
const compose = (...args) => docker('compose', '-p', PROJECT, ...args);
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

const cores = Number(await docker('info', '--format', '{{.NCPU}}'));
if (cores < 4) throw new Error(`Docker has ${cores} cores, and a fair benchmark needs at least 4.`);

async function prepare({ hostPort }) {
  const url = `http://localhost:${hostPort}`;
  const login = await fetch(`${url}/login`, { method: 'POST', headers: { Authorization: `Basic ${btoa('test:test')}` } });
  const token = (await login.json()).data.access_token;
  for (let n = 1; n <= settings.books; n++) {
    const response = await fetch(`${url}/books`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: `Book ${n}`, author: `Author ${n}` }),
    });
    if (response.status !== 201) throw new Error(`Seeding failed with ${response.status}`);
  }
  return token;
}

async function load(id, token, scenario, seconds) {
  const { port } = apis[id];
  const variables = {
    BASE_URL: `http://${id}:${port}`, TOKEN: token, SCENARIO: scenario,
    BOOKS: settings.books, CONNECTIONS: settings.connections, SECONDS: seconds,
  };
  return JSON.parse(await docker(
    'run', '--rm', '--cpuset-cpus', `2-${cores - 1}`, '--network', `${PROJECT}_default`, '-v', `${root}bench/scenario.js:/scenario.js:ro`, K6,
    'run', '--quiet', '--no-usage-report', ...Object.entries(variables).flatMap(([key, value]) => ['-e', `${key}=${value}`]), '/scenario.js',
  ));
}

async function usage(id) {
  await sleep(1500);
  const { CPUPerc, MemUsage } = JSON.parse(await docker('stats', '--no-stream', '--format', '{{json .}}', `${PROJECT}-${id}-1`));
  const [, amount, unit] = MemUsage.match(/^([\d.]+)(\w+)/);
  return { cpuPercent: parseFloat(CPUPerc), memoryMb: Number(amount) * { KiB: 1 / 1024, MiB: 1, GiB: 1024 }[unit] };
}

async function measure(id, token, scenario) {
  await load(id, token, scenario, WARM_UP_SECONDS);
  const runs = [];
  for (let n = 0; n < settings.runs; n++) {
    const [speed, used] = await Promise.all([load(id, token, scenario, settings.seconds), usage(id)]);
    runs.push({ ...speed, ...used });
  }
  return Object.fromEntries(
    Object.keys(runs[0]).map((key) => {
      const values = runs.map((result) => result[key]);
      const value = key === 'errorRate' ? Math.max(...values) : median(values);
      return [key, Number(value.toFixed(key === 'errorRate' ? 5 : 2))];
    }),
  );
}

const results = Object.fromEntries(scenarios.map(({ id }) => [id, {}]));
const versions = {};

try {
  await compose('build', ...Object.keys(apis));
  for (const id of Object.keys(apis)) {
    await compose('up', '-d', '--wait', id);
    versions[id] = (await docker('exec', `${PROJECT}-${id}-1`, ...apis[id].version)).replace(/^(go|v|Python |PHP |rustc )|( \(.*)$/g, '');
    const token = await prepare(apis[id]);
    await load(id, token, 'mixed', FIRST_WARM_UP_SECONDS);
    for (const { id: scenario } of scenarios) {
      const result = await measure(id, token, scenario);
      results[scenario][id] = result;
      console.log(id.padEnd(18), scenario.padEnd(7), JSON.stringify(result));
      if (result.errorRate > 0) console.warn(`  ${id} returned errors, so treat this result with care.`);
      if (result.cpuPercent < 80) console.warn(`  ${id} was not kept busy, so something else set the pace.`);
    }
    await compose('down', '-v');
  }

  await writeFile(output, `${JSON.stringify({
    measuredAt: new Date().toISOString(),
    machine: { cpu: os.cpus()[0].model, docker: await docker('version', '--format', '{{.Server.Version}}') },
    settings, scenarios, versions, results,
  }, null, 2)}\n`);
  console.log(`Wrote ${output}`);
} finally {
  await compose('down', '-v');
}
