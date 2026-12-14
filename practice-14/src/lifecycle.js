export function createShutdown({ server, pool, logger, timeoutMs = 10000 } = {}) {
  let shutdownPromise = null;

  return function shutdown(signal = 'SIGTERM') {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shutdownPromise = (async () => {
      logger?.info?.('shutdown_started', { signal });

      let timer;
      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Превышено время корректного завершения (' + timeoutMs + ' мс).'));
        }, timeoutMs);
        timer.unref?.();
      });

      const closeResources = async () => {
        if (server) {
          await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
          });
        }
        if (pool) {
          await pool.end();
        }
      };

      try {
        await Promise.race([closeResources(), timeoutPromise]);
        logger?.info?.('shutdown_completed', { signal });
      } catch (error) {
        logger?.error?.('shutdown_failed', { signal, reason: error.message });
        throw error;
      } finally {
        clearTimeout(timer);
      }
    })();

    return shutdownPromise;
  };
}
