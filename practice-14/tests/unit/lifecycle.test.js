import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

test('shutdown прекращает приём запросов, закрывает pool и пишет итоговый лог', async () => {
  const order = [];
  const server = {
    close(callback) {
      order.push('server_close');
      callback();
    },
  };
  const pool = {
    async end() {
      order.push('pool_end');
    },
  };
  const logger = {
    info(event, fields) {
      order.push(event + ':' + fields.signal);
    },
  };

  const shutdown = createShutdown({ server, pool, logger, timeoutMs: 500 });
  await shutdown('SIGTERM');

  assert.deepEqual(order, [
    'shutdown_started:SIGTERM',
    'server_close',
    'pool_end',
    'shutdown_completed:SIGTERM',
  ]);
});

test('повторный shutdown возвращает тот же promise и не закрывает ресурсы дважды', async () => {
  let serverCloses = 0;
  let poolEnds = 0;

  const server = {
    close(callback) {
      serverCloses += 1;
      setTimeout(callback, 10);
    },
  };
  const pool = {
    async end() {
      poolEnds += 1;
    },
  };

  const shutdown = createShutdown({ server, pool, timeoutMs: 500 });
  const first = shutdown('SIGINT');
  const second = shutdown('SIGTERM');

  assert.strictEqual(first, second);
  await Promise.all([first, second]);

  assert.equal(serverCloses, 1);
  assert.equal(poolEnds, 1);
});

test('shutdown завершается ошибкой после ограниченного таймаута', async () => {
  const server = {
    close() {
      // Имитация зависшего соединения (callback не вызывается)
    },
  };

  const shutdown = createShutdown({ server, timeoutMs: 30 });
  await assert.rejects(() => shutdown('SIGTERM'), /Превышено время/);
});
