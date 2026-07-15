import express from 'express';
import type { Env } from './config/env';
import { AppDatabase } from './repositories/db';
import { ConversationRepository } from './repositories/conversationRepo';
import { MessageRepository } from './repositories/messageRepo';
import { ConversationService } from './services/conversationService';
import { requestId } from './middleware/requestId';
import { errorHandler, notFound } from './middleware/errorHandler';
import { healthRouter } from './routes/health';
import { conversationRouter } from './routes/conversations';

export interface AppRuntime {
  app: express.Express;
  db: AppDatabase;
}

export function createApp(env: Env): AppRuntime {
  const db = new AppDatabase(env.DB_PATH);
  const conversations = new ConversationRepository(db.connection);
  const messages = new MessageRepository(db.connection);
  const service = new ConversationService(conversations, messages);
  const app = express();

  app.use(requestId);
  app.use(express.json({ limit: '64kb' }));
  app.use(healthRouter(env));
  app.use('/api', conversationRouter(service));
  app.use(notFound);
  app.use(errorHandler);
  return { app, db };
}
