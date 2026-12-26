// Runs inside k6. One scenario, as fast as the API will answer.
import exec from 'k6/execution';
import http from 'k6/http';
import { Counter } from 'k6/metrics';

const { BASE_URL, TOKEN, SCENARIO, BOOKS, CONNECTIONS, SECONDS, EACH_SECOND } = __ENV;

export const options = {
  vus: Number(CONNECTIONS),
  duration: `${SECONDS}s`,
  discardResponseBodies: true,
  // Labelling every request with its address and more takes time that k6 could spend sending them.
  systemTags: ['status'],
  summaryTrendStats: ['med', 'p(95)', 'p(99)'],
};

const params = {
  headers: { Accept: 'application/json', Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
};
const book = JSON.stringify({ title: 'Dune', author: 'Frank Herbert' });
const anyBook = () => `${BASE_URL}/books/${1 + Math.floor(Math.random() * Number(BOOKS))}`;

const scenarios = {
  hello: () => http.get(`${BASE_URL}/`, params),
  read: () => http.get(anyBook(), params),
  list: () => http.get(`${BASE_URL}/books`, params),
  mixed: () => {
    const dice = Math.random();
    if (dice < 0.8) return scenarios.read();
    if (dice < 0.9) return scenarios.list();
    // A new title each time, because some APIs skip a change that changes nothing.
    return http.put(anyBook(), JSON.stringify({ title: `Dune ${__VU}.${__ITER}`, author: 'Frank Herbert' }), params);
  },
  create: () => http.post(`${BASE_URL}/books`, book, params),
  wait: () => http.get(`${BASE_URL}/wait`, params),
  primes: () => http.get(`${BASE_URL}/primes`, params),
  stream: () => http.get(`${BASE_URL}/stream`, params),
};

// A counter for each second costs next to nothing, where keeping every request's time would fill the memory.
const seconds = EACH_SECOND ? Array.from({ length: Number(SECONDS) }, (_, n) => new Counter(`second_${n}`)) : [];
let started;

export default function () {
  const response = scenarios[SCENARIO]();
  if (!EACH_SECOND) return;
  started ??= exec.scenario.startTime;
  // Requests still under way at the end finish after the last whole second, and are left out.
  if (response.status >= 200 && response.status < 400) seconds[Math.floor((Date.now() - started) / 1000)]?.add(1);
}

export function handleSummary({ metrics }) {
  const duration = metrics.http_req_duration.values;
  return {
    stdout: JSON.stringify({
      rps: metrics.http_reqs.values.rate,
      p50: duration.med,
      p95: duration['p(95)'],
      p99: duration['p(99)'],
      errorRate: metrics.http_req_failed.values.rate,
      eachSecond: seconds.map((_, n) => metrics[`second_${n}`]?.values.count ?? 0),
    }),
  };
}
