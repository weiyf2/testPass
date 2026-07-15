import { Router } from 'express';
import type { Env } from '../config/env';

export function healthRouter(env: Env): Router {
  const router = Router();
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', provider: env.MODEL_PROVIDER, time: Date.now() });
  });
  return router;
}
