import { loadEnv } from './config/env';
import { createApp } from './app';

const env = loadEnv();
const runtime = createApp(env);
const server = runtime.app.listen(env.PORT, () => {
  console.log(`server listening on http://localhost:${env.PORT}`);
});

function shutdown(): void {
  server.close(() => runtime.db.close());
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
