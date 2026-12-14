import { randomUUID } from 'node:crypto';

const LEVEL_WEIGHTS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEYS = new Set(['password', 'authorization', 'cookie', 'connectionstring']);

function redact(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redact(item, seen));
  }

  const result = {};
  for (const [key, item] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      result[key] = '[REDACTED]';
    } else {
      result[key] = redact(item, seen);
    }
  }
  return result;
}

export function createLogger({
  level = 'info',
  output = process.stdout,
  clock = () => new Date().toISOString(),
} = {}) {
  const minWeight = LEVEL_WEIGHTS[level] ?? LEVEL_WEIGHTS.info;

  function write(entryLevel, event, fields = {}) {
    const weight = LEVEL_WEIGHTS[entryLevel] ?? LEVEL_WEIGHTS.info;
    if (weight < minWeight) {
      return;
    }

    const safeFields = redact(fields);
    const record = {
      timestamp: clock(),
      level: entryLevel,
      event,
      ...safeFields,
    };
    output.write(JSON.stringify(record) + '\n');
  }

  return {
    debug: (event, fields) => write('debug', event, fields),
    info: (event, fields) => write('info', event, fields),
    warn: (event, fields) => write('warn', event, fields),
    error: (event, fields) => write('error', event, fields),
  };
}

export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
  slowThresholdMs = 500,
} = {}) {
  const log = logger ?? createLogger();

  return (req, res, next) => {
    const requestId = createRequestId();
    const startedAt = clock();
    res.set('X-Request-Id', requestId);

    res.on('finish', () => {
      const durationMs = Number((clock() - startedAt).toFixed(2));
      const rawUrl = req.originalUrl || req.url || '/';
      const path = rawUrl.split('?')[0];

      const payload = {
        requestId,
        method: req.method,
        path,
        status: res.statusCode,
        durationMs,
      };

      log.info('http_request', payload);

      if (durationMs >= slowThresholdMs) {
        log.warn('slow_http_request', {
          ...payload,
          thresholdMs: slowThresholdMs,
        });
      }
    });

    next();
  };
}
