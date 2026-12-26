const cluster = require('node:cluster');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET must be set');
  process.exit(1);
}

const cores = Number(process.env.CORES ?? 1);

if (cores > 1 && cluster.isPrimary) {
  for (let i = 0; i < cores; i++) cluster.fork();
  cluster.on('exit', (worker) => {
    if (!worker.exitedAfterDisconnect) process.exit(1);
  });
  process.on('SIGTERM', () => cluster.disconnect(() => process.exit(0)));
} else {
  const port = process.env.PORT ?? 3000;
  const server = require('./app').listen(port, () => console.log(`Listening on port ${port}`));

  process.on('SIGTERM', () => server.close(() => process.exit(0)));
}
