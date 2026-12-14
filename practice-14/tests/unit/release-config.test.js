import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const baseEnv = { DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/test' };

test('readConfig читает API_HOST и отклоняет пробельное значение', () => {
  assert.equal(readConfig(baseEnv).host, '127.0.0.1');
  assert.equal(readConfig({ ...baseEnv, API_HOST: '0.0.0.0' }).host, '0.0.0.0');

  for (const badHost of ['', '   ', '127.0.0.1 80', 'a'.repeat(256)]) {
    assert.throws(() => readConfig({ ...baseEnv, API_HOST: badHost }), /API_HOST/, badHost);
  }
});

test('readConfig применяет безопасные значения NODE_ENV, LOG_LEVEL и RELEASE_VERSION', () => {
  const defaults = readConfig(baseEnv);
  assert.equal(defaults.environment, 'development');
  assert.equal(defaults.logLevel, 'info');
  assert.equal(defaults.releaseVersion, '0.0.0-local');

  const custom = readConfig({
    ...baseEnv,
    NODE_ENV: 'production',
    LOG_LEVEL: 'warn',
    RELEASE_VERSION: '1.0.0-rc.1',
  });
  assert.equal(custom.environment, 'production');
  assert.equal(custom.logLevel, 'warn');
  assert.equal(custom.releaseVersion, '1.0.0-rc.1');
});

test('readConfig отклоняет неизвестные environment, log level и release version', () => {
  assert.throws(() => readConfig({ ...baseEnv, NODE_ENV: 'staging' }), /NODE_ENV/);
  assert.throws(() => readConfig({ ...baseEnv, LOG_LEVEL: 'verbose' }), /LOG_LEVEL/);
  assert.throws(() => readConfig({ ...baseEnv, RELEASE_VERSION: '' }), /RELEASE_VERSION/);
  assert.throws(() => readConfig({ ...baseEnv, RELEASE_VERSION: '1.0.0 beta' }), /RELEASE_VERSION/);
  assert.throws(
    () => readConfig({ ...baseEnv, RELEASE_VERSION: 'v'.repeat(65) }),
    /RELEASE_VERSION/,
  );
});

test('readConfig запрещает ENABLE_DEBUG_RESET=true в production', () => {
  assert.throws(
    () => readConfig({ ...baseEnv, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'true' }),
    /production/i,
  );
  assert.equal(
    readConfig({ ...baseEnv, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'false' })
      .enableDebugReset,
    false,
  );
});
