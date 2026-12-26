// The slow service that every API calls for GET /wait. It answers after a tenth of a second, however many ask at once.
import { createServer } from 'node:http';

const DELAY_MS = 100;
const answer = JSON.stringify({ message: 'Worth the wait' });

createServer((request, response) => {
  const reply = () => {
    response.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(answer) });
    response.end(answer);
  };
  if (request.url === '/health') reply();
  else setTimeout(reply, DELAY_MS);
}).listen(3000, '0.0.0.0', 4096);

process.on('SIGTERM', () => process.exit());
