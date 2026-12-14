import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { request, startServer } from '../support/http.js';

async function withApp(options, run) {
  const running = await startServer(createApp(options));
  try {
    await run(running.origin);
  } finally {
    await running.close();
  }
}

test('GET /health/live отвечает 200 без обращения к хранилищу', async () => {
  const brokenStore = new Proxy(
    {},
    {
      get() {
        throw new Error('Liveness не должен обращаться к БД');
      },
    },
  );

  await withApp({ store: brokenStore, releaseVersion: '1.0.0' }, async (origin) => {
    const { response, body } = await request(origin, '/health/live');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ok' });
  });
});

test('GET /health/ready возвращает 200 и версию при доступной базе', async () => {
  const store = {
    async ping() {
      return true;
    },
  };

  await withApp({ store, releaseVersion: '1.0.0' }, async (origin) => {
    const { response, body } = await request(origin, '/health/ready');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ready', version: '1.0.0' });
  });
});

test('GET /health/ready возвращает 503 без раскрытия деталей ошибки при отказе БД', async () => {
  const store = {
    async ping() {
      throw Object.assign(new Error('connect ECONNREFUSED 10.0.0.5:5432 user=tip_app'), {
        code: 'ECONNREFUSED',
      });
    },
  };

  await withApp({ store, releaseVersion: '1.0.0' }, async (origin) => {
    const { response, body } = await request(origin, '/health/ready');
    assert.equal(response.status, 503);
    assert.deepEqual(body, { status: 'not_ready', version: '1.0.0' });
    assert.doesNotMatch(JSON.stringify(body), /ECONNREFUSED|10\.0\.0\.5|tip_app/);
  });
});
