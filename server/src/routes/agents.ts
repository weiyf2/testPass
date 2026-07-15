import { Router } from 'express';
import { listPublicAgents } from '../prompt/agents';

export function agentRouter(): Router {
  const router = Router();
  router.get('/agents', (_req, res) => {
    res.json({ agents: listPublicAgents() });
  });
  return router;
}
