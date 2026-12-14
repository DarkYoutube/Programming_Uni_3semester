import { Router } from 'express';

export function createHealthRouter({ store, releaseVersion = '0.0.0-local' } = {}) {
  if (!store) {
    throw new TypeError('Для health router требуется хранилище.');
  }

  const router = Router({ caseSensitive: true });

  router.get('/live', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  router.get('/ready', async (req, res) => {
    try {
      const ok = await store.ping();
      if (!ok) {
        return res.status(503).json({ status: 'not_ready', version: releaseVersion });
      }
      return res.status(200).json({ status: 'ready', version: releaseVersion });
    } catch (_error) {
      return res.status(503).json({ status: 'not_ready', version: releaseVersion });
    }
  });

  return router;
}
