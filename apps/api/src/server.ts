import app, { environment as config } from './app.js';

const server = app.listen(config.PORT, config.HOST, (error?: Error) => {
  if (error) {
    console.error(JSON.stringify({ event: 'listen_failed' }));
    process.exitCode = 1;
    return;
  }
  console.info(JSON.stringify({ event: 'listening', port: config.PORT }));
});
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => server.close());
}
