import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createLogger, requestLogger } from '../../src/logger.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

function memoryOutput() {
  const lines = [];
  return {
    lines,
    write(chunk) {
      lines.push(chunk);
    },
  };
}

test('logger пишет одну JSON-запись с обязательными полями', () => {
  const output = memoryOutput();
  const logger = createLogger({
    level: 'info',
    output,
    clock: () => '2026-12-14T15:00:00.000Z',
  });

  logger.info('server_started', { port: 5505 });

  assert.equal(output.lines.length, 1);
  assert.ok(output.lines[0].endsWith('\n'));
  const parsed = JSON.parse(output.lines[0]);
  assert.deepEqual(parsed, {
    timestamp: '2026-12-14T15:00:00.000Z',
    level: 'info',
    event: 'server_started',
    port: 5505,
  });
});

test('logger отбрасывает события ниже настроенного уровня', () => {
  const output = memoryOutput();
  const logger = createLogger({ level: 'warn', output });

  logger.debug('dbg', { a: 1 });
  logger.info('inf', { a: 2 });
  logger.warn('wrn', { a: 3 });
  logger.error('err', { a: 4 });

  assert.equal(output.lines.length, 2);
  assert.equal(JSON.parse(output.lines[0]).level, 'warn');
  assert.equal(JSON.parse(output.lines[1]).level, 'error');
});

test('logger скрывает password, authorization, cookie и connectionString', () => {
  const output = memoryOutput();
  const logger = createLogger({ level: 'info', output });

  logger.info('config_loaded', {
    password: 'secret_password',
    Authorization: 'Bearer secret_token',
    nested: {
      Cookie: 'session=secret_cookie',
      connectionString: 'postgresql://user:secret@localhost:5432/db',
      safe: 'visible',
    },
  });

  const raw = output.lines[0];
  assert.doesNotMatch(raw, /secret_password|secret_token|secret_cookie|secret@localhost/);
  const parsed = JSON.parse(raw);
  assert.equal(parsed.password, '[REDACTED]');
  assert.equal(parsed.Authorization, '[REDACTED]');
  assert.equal(parsed.nested.Cookie, '[REDACTED]');
  assert.equal(parsed.nested.connectionString, '[REDACTED]');
  assert.equal(parsed.nested.safe, 'visible');
});

test('requestLogger возвращает X-Request-Id и фиксирует метод, путь, статус и durationMs', async () => {
  const output = memoryOutput();
  const logger = createLogger({
    level: 'info',
    output,
    clock: () => '2026-12-14T15:00:00.000Z',
  });

  const app = createApp({ store: createFakeStore(), logger });
  const running = await startServer(app);
  try {
    const { response } = await request(running.origin, '/api/tasks?q=secret_search');
    assert.equal(response.status, 200);
    const requestId = response.headers.get('x-request-id');
    assert.ok(requestId && requestId.length > 0);

    assert.equal(output.lines.length, 1);
    const entry = JSON.parse(output.lines[0]);
    assert.equal(entry.event, 'http_request');
    assert.equal(entry.requestId, requestId);
    assert.equal(entry.method, 'GET');
    assert.equal(entry.path, '/api/tasks');
    assert.equal(entry.status, 200);
    assert.equal(typeof entry.durationMs, 'number');
  } finally {
    await running.close();
  }
});

test('вариант 5: requestLogger пишет отдельное событие warn при превышении порога длительности', () => {
  const output = memoryOutput();
  const logger = createLogger({ level: 'info', output, clock: () => '2026-12-14T15:00:00.000Z' });
  const times = [100, 350];
  const middleware = requestLogger({
    logger,
    createRequestId: () => 'req-slow-5',
    clock: () => times.shift(),
    slowThresholdMs: 200,
  });

  let finishHandler;
  const req = { method: 'GET', originalUrl: '/api/tasks?priority=high' };
  const res = {
    statusCode: 200,
    headers: {},
    set(name, val) {
      this.headers[name] = val;
    },
    on(event, handler) {
      if (event === 'finish') {
        finishHandler = handler;
      }
    },
  };

  middleware(req, res, () => {});
  finishHandler();

  assert.equal(output.lines.length, 2);
  const infoLog = JSON.parse(output.lines[0]);
  const warnLog = JSON.parse(output.lines[1]);

  assert.equal(infoLog.level, 'info');
  assert.equal(infoLog.event, 'http_request');

  assert.equal(warnLog.level, 'warn');
  assert.equal(warnLog.event, 'slow_http_request');
  assert.equal(warnLog.requestId, 'req-slow-5');
  assert.equal(warnLog.durationMs, 250);
  assert.equal(warnLog.thresholdMs, 200);
});
