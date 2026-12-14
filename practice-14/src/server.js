import { once } from 'node:events';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createShutdown } from './lifecycle.js';
import { createLogger } from './logger.js';
import { createPostgresStore } from './store.js';

let pool;
let server;
let logger = createLogger();

try {
  const config = readConfig();
  logger = createLogger({ level: config.logLevel });
  pool = createPool(config.connectionString);
  const store = createPostgresStore(pool);
  await store.ping();

  const app = createApp({
    store,
    enableDebugReset: config.enableDebugReset,
    logger,
    releaseVersion: config.releaseVersion,
    slowRequestMs: config.slowRequestMs,
  });

  server = app.listen(config.port, config.host);
  await once(server, 'listening');

  logger.info('server_started', {
    host: config.host,
    port: config.port,
    environment: config.environment,
    version: config.releaseVersion,
  });

  const shutdown = createShutdown({ server, pool, logger });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      shutdown(signal)
        .then(() => {
          process.exitCode = 0;
        })
        .catch(() => {
          process.exitCode = 1;
        });
    });
  }
} catch (error) {
  logger.error('server_start_failed', { reason: error.message });
  if (pool) {
    await pool.end().catch(() => {});
  }
  process.exitCode = 1;
}
