const ENVIRONMENTS = new Set(['development', 'test', 'production']);
const LOG_LEVELS = new Set(['debug', 'info', 'warn', 'error']);

function parseHost(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 255 || /\s/.test(raw)) {
    throw new Error('API_HOST должен быть непустой строкой без пробелов длиной до 255 символов.');
  }
  return raw;
}

function parsePort(raw) {
  if (!/^\d+$/.test(raw)) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  return port;
}

function parseBoolean(raw, name) {
  if (raw === undefined) {
    return false;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  throw new Error(name + ' должен быть true или false.');
}

function parseEnvironment(raw) {
  const value = raw ?? 'development';
  if (!ENVIRONMENTS.has(value)) {
    throw new Error('NODE_ENV должен быть development, test или production.');
  }
  return value;
}

function parseLogLevel(raw) {
  const value = raw ?? 'info';
  if (!LOG_LEVELS.has(value)) {
    throw new Error('LOG_LEVEL должен быть debug, info, warn или error.');
  }
  return value;
}

function parseReleaseVersion(raw) {
  const value = raw ?? '0.0.0-local';
  if (!/^[a-zA-Z0-9._-]{1,64}$/.test(value)) {
    throw new Error('RELEASE_VERSION должен содержать от 1 до 64 допустимых символов.');
  }
  return value;
}

function parseSlowRequestMs(raw) {
  const value = raw ?? '500';
  if (!/^\d+$/.test(value)) {
    throw new Error('SLOW_REQUEST_MS должен быть неотрицательным целым числом.');
  }
  return Number(value);
}

export function readConfig(env = process.env) {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('Не задан DATABASE_URL. Создайте .env по образцу .env.example.');
  }

  const environment = parseEnvironment(env.NODE_ENV);
  const enableDebugReset = parseBoolean(env.ENABLE_DEBUG_RESET, 'ENABLE_DEBUG_RESET');

  if (environment === 'production' && enableDebugReset) {
    throw new Error('ENABLE_DEBUG_RESET=true запрещён в режиме production.');
  }

  return {
    host: parseHost(env.API_HOST ?? '127.0.0.1'),
    port: parsePort(env.API_PORT ?? '5505'),
    connectionString,
    enableDebugReset,
    environment,
    logLevel: parseLogLevel(env.LOG_LEVEL),
    releaseVersion: parseReleaseVersion(env.RELEASE_VERSION),
    slowRequestMs: parseSlowRequestMs(env.SLOW_REQUEST_MS),
  };
}
