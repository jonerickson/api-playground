// Runs inside k6. One scenario, as fast as the API will answer.
import http from 'k6/http';

const { BASE_URL, TOKEN, SCENARIO, BOOKS, CONNECTIONS, SECONDS } = __ENV;

export const options = {
  vus: Number(CONNECTIONS),
  duration: `${SECONDS}s`,
  discardResponseBodies: true,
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
    if (dice < 0.8) scenarios.read();
    else if (dice < 0.9) scenarios.list();
    // A new title each time, because some APIs skip a change that changes nothing.
    else http.put(anyBook(), JSON.stringify({ title: `Dune ${__VU}.${__ITER}`, author: 'Frank Herbert' }), params);
  },
  create: () => http.post(`${BASE_URL}/books`, book, params),
};

export default scenarios[SCENARIO];

export function handleSummary({ metrics }) {
  const duration = metrics.http_req_duration.values;
  return {
    stdout: JSON.stringify({
      rps: metrics.http_reqs.values.rate,
      p50: duration.med,
      p95: duration['p(95)'],
      p99: duration['p(99)'],
      errorRate: metrics.http_req_failed.values.rate,
    }),
  };
}
