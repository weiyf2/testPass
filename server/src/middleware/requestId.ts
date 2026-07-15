import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requestId: RequestHandler = (req, res, next) => {
  req.requestId = `req_${randomUUID().slice(0, 8)}`;
  res.setHeader('X-Request-Id', req.requestId);
  next();
};
