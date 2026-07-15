import type { ConversationRepository } from '../repositories/conversationRepo';
import type { MessageRepository } from '../repositories/messageRepo';
import type { Conversation, Message } from '../types';

export class ConversationService {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly messages: MessageRepository
  ) {}

  create(input: { title?: string; agentId?: string }): Conversation {
    return this.conversations.create(input);
  }

  list(): Conversation[] {
    return this.conversations.list();
  }

  messagesFor(conversationId: string): Message[] {
    return this.messages.listByConversation(conversationId);
  }
}
