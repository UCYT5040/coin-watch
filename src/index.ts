import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const app = createApp(config);

  let shuttingDown = false;
  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down Coin Watch...`);
    try {
      await app.stop();
      process.exit(0);
    } catch (error) {
      console.error('Error while stopping Coin Watch:', error);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  if (config.socketMode) {
    await app.start();
    console.log('Coin Watch is running in Socket Mode.');
  } else {
    await app.start(config.port);
    console.log(`Coin Watch is running in HTTP Mode on port ${config.port}.`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
