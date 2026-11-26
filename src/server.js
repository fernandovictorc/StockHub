import { createApp } from './app.js';
import { validateRequiredEnv } from './config/env.js';
import { closePool } from './config/database.js';
import { logger } from './utils/logger.js';

async function start() {
  const cfg = validateRequiredEnv();
  const app = createApp();

  const server = app.listen(cfg.port, () => {
    logger.info('server_started', {
      module: 'server',
      port: cfg.port,
      nodeEnv: cfg.nodeEnv
    });
  });

  const shutdown = async (signal) => {
    logger.info('server_stopping', { module: 'server', signal });
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  logger.error('server_boot_failed', {
    module: 'server',
    errorMessage: err.message
  });
  process.exit(1);
});
