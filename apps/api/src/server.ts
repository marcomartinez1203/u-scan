import { createApp } from './app.js';
import { readEnvironment } from './config/environment.js';
import { readProject, serverClient } from './database/supabase.js';

const config = readEnvironment(process.env);
const project =
  process.env.SUPABASE_URL || process.env.SUPABASE_PUBLISHABLE_KEY
    ? readProject(process.env)
    : undefined;
const app = createApp(config, project);
if (project) app.locals.supabase = serverClient(project);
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
