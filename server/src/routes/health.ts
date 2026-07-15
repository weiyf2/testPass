import { Router } from 'express';
import type { ModelProvider } from '../providers/types';

export function healthRouter(provider: Pick<ModelProvider, 'name'>): Router {
  const router = Router();
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', provider: provider.name, time: Date.now() });
  });
  return router;
}
