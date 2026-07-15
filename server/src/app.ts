import express from 'express';
import type { Env } from './config/env';
import { AppDatabase } from './repositories/db';
import { ConversationRepository } from './repositories/conversationRepo';
import { MessageRepository } from './repositories/messageRepo';
import { ConversationService } from './services/conversationService';
import { MessageService } from './services/messageService';
import { StreamManager } from './services/streamManager';
import { requestId } from './middleware/requestId';
import { errorHandler, notFound } from './middleware/errorHandler';
import { healthRouter } from './routes/health';
import { conversationRouter } from './routes/conversations';
import { messageRouter } from './routes/messages';
import { agentRouter } from './routes/agents';
import { getProvider } from './providers';
import type { ModelProvider } from './providers/types';

export interface AppRuntime {
  app: express.Express;
  db: AppDatabase;
  provider: ModelProvider;
  messageService: MessageService;
}

export function createApp(env: Env, options: { provider?: ModelProvider } = {}): AppRuntime {
  const db = new AppDatabase(env.DB_PATH);
  const conversations = new ConversationRepository(db.connection);
  const messages = new MessageRepository(db.connection);
  const conversationService = new ConversationService(conversations, messages);
  const provider = options.provider ?? getProvider(env);
  const messageService = new MessageService(
    conversations,
    messages,
    provider,
    new StreamManager(),
    env
  );
  const app = express();

  app.use(requestId);
  app.use(express.json({ limit: '64kb' }));
  app.use(healthRouter(provider));
  app.use('/api', conversationRouter(conversationService));
  app.use('/api', messageRouter(messageService));
  app.use('/api', agentRouter());
  app.use(notFound);
  app.use(errorHandler);
  return { app, db, provider, messageService };
}
