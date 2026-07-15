import type { ErrorRequestHandler, RequestHandler } from 'express';

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'MODEL_UNAVAILABLE'
  | 'MODEL_TIMEOUT'
  | 'OUTPUT_SCHEMA_INVALID'
  | 'INTERNAL';

export class AppError extends Error {
  constructor(readonly code: ErrorCode, message: string, readonly statusCode = 500) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new AppError('NOT_FOUND', '资源不存在', 404));
};

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (res.headersSent) return;
  const appError = error instanceof AppError
    ? error
    : error instanceof SyntaxError
      ? new AppError('VALIDATION_ERROR', '请求 JSON 格式无效', 400)
      : new AppError('INTERNAL', '服务器内部错误', 500);
  res.status(appError.statusCode).json({
    error: { code: appError.code, message: appError.message, requestId: req.requestId }
  });
};
