import { Router, type Request, type Response } from 'express';
import { AppError } from '../middleware/errorHandler';
import type { MessageEvent, MessageService } from '../services/messageService';

function prepareSse(res: Response): void {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
}

function writeEvent(res: Response, event: MessageEvent): void {
  if (!res.writableEnded && !res.destroyed) {
    res.write(`event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`);
  }
}

function attachDisconnectCancellation(req: Request, res: Response, cancel: () => void): void {
  req.on('close', () => {
    if (!req.complete) cancel();
  });
  res.on('close', () => {
    if (!res.writableEnded) cancel();
  });
}

export function messageRouter(service: MessageService): Router {
  const router = Router();

  router.post('/conversations/:id/messages', async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as { content?: unknown; agentId?: unknown };
      if (typeof body.content !== 'string' || !body.content.trim()) {
        throw new AppError('VALIDATION_ERROR', 'content 不能为空', 400);
      }
      if (typeof body.agentId !== 'string' || !body.agentId.trim()) {
        throw new AppError('VALIDATION_ERROR', 'agentId 不能为空', 400);
      }
      service.assertConversation(req.params.id);
      prepareSse(res);
      let messageId: string | null = null;
      const sink = (event: MessageEvent) => {
        messageId = event.data.messageId;
        writeEvent(res, event);
      };
      attachDisconnectCancellation(req, res, () => {
        if (messageId) {
          try { service.cancel(req.params.id, messageId); } catch { /* connection is already closed */ }
        }
      });
      await service.send(req.params.id, body.content.trim(), body.agentId.trim(), req.requestId, sink);
      if (!res.writableEnded && !res.destroyed) res.end();
    } catch (error) {
      if (res.headersSent) {
        if (!res.writableEnded && !res.destroyed) res.end();
        return;
      }
      next(error);
    }
  });

  router.post('/conversations/:id/messages/:messageId/cancel', (req, res, next) => {
    try {
      service.cancel(req.params.id, req.params.messageId);
      res.json({ ok: true, status: 'cancelled' });
    } catch (error) {
      next(error);
    }
  });

  router.post('/conversations/:id/messages/:messageId/retry', async (req, res, next) => {
    try {
      service.assertRetryable(req.params.id, req.params.messageId);
      prepareSse(res);
      attachDisconnectCancellation(req, res, () => {
        try { service.cancel(req.params.id, req.params.messageId); } catch { /* connection is already closed */ }
      });
      await service.regenerate(
        req.params.id,
        req.params.messageId,
        req.requestId,
        (event) => writeEvent(res, event)
      );
      if (!res.writableEnded && !res.destroyed) res.end();
    } catch (error) {
      if (res.headersSent) {
        if (!res.writableEnded && !res.destroyed) res.end();
        return;
      }
      next(error);
    }
  });

  return router;
}
