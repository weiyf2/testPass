import { Router } from 'express';
import { AppError } from '../middleware/errorHandler';
import type { ConversationService } from '../services/conversationService';

export function conversationRouter(service: ConversationService): Router {
  const router = Router();

  router.post('/conversations', (req, res, next) => {
    try {
      const body = (req.body ?? {}) as { title?: unknown; agentId?: unknown };
      if (body.title !== undefined && typeof body.title !== 'string') {
        throw new AppError('VALIDATION_ERROR', 'title 必须是字符串', 400);
      }
      if (body.agentId !== undefined && typeof body.agentId !== 'string') {
        throw new AppError('VALIDATION_ERROR', 'agentId 必须是字符串', 400);
      }
      const conversation = service.create({ title: body.title, agentId: body.agentId });
      res.status(201).json({ conversation });
    } catch (error) {
      next(error);
    }
  });

  router.get('/conversations', (_req, res) => {
    res.json({ conversations: service.list() });
  });

  router.get('/conversations/:id/messages', (req, res, next) => {
    try {
      const conversation = service.list().find((item) => item.id === req.params.id);
      if (!conversation) throw new AppError('NOT_FOUND', '会话不存在', 404);
      res.json({ messages: service.messagesFor(req.params.id) });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
