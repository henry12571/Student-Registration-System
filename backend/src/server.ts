import { createApp } from './app';
import { connectDB } from './config/db';
import { env } from './config/env';
import { runMigrations } from './scripts/migrate';

async function bootstrap() {
  await connectDB(env.mongodbUri);
  await runMigrations();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`SSRMS API server running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start SSRMS API server:', err);
  process.exit(1);
});
