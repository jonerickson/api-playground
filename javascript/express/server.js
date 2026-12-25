if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET must be set');
  process.exit(1);
}

const port = process.env.PORT ?? 3000;
const server = require('./app').listen(port, () => console.log(`Listening on port ${port}`));

process.on('SIGTERM', () => server.close(() => process.exit(0)));
