import type { Env } from '../config/env';
import { AppError, type ErrorCode } from '../middleware/errorHandler';
import { getAgent } from '../prompt/agents';
import { createPromptBuilder } from '../prompt/builder';
import { finalizeAndValidate } from '../prompt/validate';
import { ProviderError, type GenerateInput, type ModelProvider } from '../providers/types';
import type { ConversationRepository } from '../repositories/conversationRepo';
import type { MessageRepository } from '../repositories/messageRepo';
import type { AssistantPayload, Message } from '../types';
import type { StreamManager } from './streamManager';

export type MessageEvent =
  | { event: 'message.created'; data: { messageId: string; role: 'assistant'; status: 'streaming'; createdAt: number } }
  | { event: 'message.delta'; data: { messageId: string; delta: string } }
  | { event: 'message.completed'; data: { messageId: string; status: 'completed'; payload: AssistantPayload; meta?: { degraded: true } } }
  | { event: 'message.cancelled'; data: { messageId: string; status: 'cancelled' } }
  | { event: 'message.error'; data: { messageId: string; code: ErrorCode; message: string; requestId: string } };

type EventSink = (event: MessageEvent) => void;

export class MessageService {
  private readonly promptBuilder: ReturnType<typeof createPromptBuilder>;

  constructor(
    private readonly conversations: ConversationRepository,
    private readonly messages: MessageRepository,
    private readonly provider: ModelProvider,
    private readonly streams: StreamManager,
    env: Pick<Env, 'HISTORY_MAX_TURNS'>
  ) {
    this.promptBuilder = createPromptBuilder(env);
  }

  assertConversation(conversationId: string): void {
    if (!this.conversations.findById(conversationId)) {
      throw new AppError('NOT_FOUND', '会话不存在', 404);
    }
  }

  private agent(agentId: string) {
    const agent = getAgent(agentId);
    if (!agent) throw new AppError('VALIDATION_ERROR', 'agentId 不存在', 400);
    return agent;
  }

  async send(
    conversationId: string,
    content: string,
    agentId: string,
    requestId: string,
    sink: EventSink
  ): Promise<void> {
    this.assertConversation(conversationId);
    const agent = this.agent(agentId);
    const history = this.messages.listByConversation(conversationId);
    const exchange = this.messages.createExchange(conversationId, content, agentId);
    this.conversations.touch(conversationId, content);
    const built = this.promptBuilder(agent, history, content);
    await this.generate(exchange.assistant, {
      system: built.system,
      messages: built.messages,
      agentId: built.meta.agentId,
      outputHint: built.outputHint
    }, requestId, sink, false);
  }

  async regenerate(
    conversationId: string,
    messageId: string,
    requestId: string,
    sink: EventSink
  ): Promise<void> {
    const assistant = this.assertRetryable(conversationId, messageId);
    const user = this.messages.findPreviousUserMessage(assistant);
    if (!user) throw new AppError('NOT_FOUND', '未找到关联的用户消息', 404);
    const agent = this.agent(assistant.agentId ?? 'work-assistant');
    const history = this.messages.listByConversation(conversationId)
      .filter((message) => message.createdAt < user.createdAt || message.id === user.id)
      .filter((message) => message.id !== user.id);
    const built = this.promptBuilder(agent, history, user.content);
    await this.generate(assistant, {
      system: built.system,
      messages: built.messages,
      agentId: built.meta.agentId,
      outputHint: built.outputHint
    }, requestId, sink, true);
  }

  assertRetryable(conversationId: string, messageId: string): Message {
    this.assertConversation(conversationId);
    const assistant = this.messages.findById(messageId);
    if (!assistant || assistant.conversationId !== conversationId || assistant.role !== 'assistant') {
      throw new AppError('NOT_FOUND', '消息不存在', 404);
    }
    if (assistant.status !== 'failed' && assistant.status !== 'cancelled') {
      throw new AppError('VALIDATION_ERROR', '仅失败或已取消的消息可以重试', 400);
    }
    return assistant;
  }

  cancel(conversationId: string, messageId: string): void {
    this.assertConversation(conversationId);
    const message = this.messages.findById(messageId);
    if (!message || message.conversationId !== conversationId || message.role !== 'assistant') {
      throw new AppError('NOT_FOUND', '消息不存在', 404);
    }
    this.streams.abort(messageId);
    if (message.status === 'pending' || message.status === 'streaming') {
      this.messages.cancel(messageId);
    } else if (message.status !== 'cancelled') {
      throw new AppError('VALIDATION_ERROR', '该消息当前不可取消', 400);
    }
  }

  private async generate(
    assistant: Message,
    input: GenerateInput,
    requestId: string,
    sink: EventSink,
    reset: boolean
  ): Promise<void> {
    const controller = this.streams.create(assistant.id);
    const streaming = this.messages.markStreaming(assistant.id, reset);
    if (!streaming) {
      this.streams.delete(assistant.id);
      throw new AppError('INTERNAL', '无法启动消息生成', 500);
    }
    sink({
      event: 'message.created',
      data: { messageId: assistant.id, role: 'assistant', status: 'streaming', createdAt: streaming.createdAt }
    });

    let content = '';
    try {
      for await (const chunk of this.provider.generate(input, controller.signal)) {
        if (controller.signal.aborted) break;
        if (!this.messages.appendContent(assistant.id, chunk.delta)) break;
        content += chunk.delta;
        sink({ event: 'message.delta', data: { messageId: assistant.id, delta: chunk.delta } });
      }

      if (controller.signal.aborted || this.messages.findById(assistant.id)?.status === 'cancelled') {
        this.messages.cancel(assistant.id);
        sink({ event: 'message.cancelled', data: { messageId: assistant.id, status: 'cancelled' } });
        return;
      }

      const validated = await finalizeAndValidate(this.provider, input, content);
      if (controller.signal.aborted) {
        this.messages.cancel(assistant.id);
        sink({ event: 'message.cancelled', data: { messageId: assistant.id, status: 'cancelled' } });
        return;
      }
      if (!this.messages.complete(assistant.id, validated.payload)) return;
      sink({
        event: 'message.completed',
        data: {
          messageId: assistant.id,
          status: 'completed',
          payload: validated.payload,
          ...(validated.degraded ? { meta: { degraded: true as const } } : {})
        }
      });
    } catch (error) {
      if (controller.signal.aborted) {
        this.messages.cancel(assistant.id);
        sink({ event: 'message.cancelled', data: { messageId: assistant.id, status: 'cancelled' } });
        return;
      }
      const code: ErrorCode = error instanceof ProviderError
        ? error.code
        : error instanceof Error && error.message === 'OUTPUT_SCHEMA_INVALID'
          ? 'OUTPUT_SCHEMA_INVALID'
          : 'MODEL_UNAVAILABLE';
      const message = code === 'OUTPUT_SCHEMA_INVALID'
        ? '模型输出不符合结构化契约'
        : error instanceof Error ? error.message : '模型服务暂时不可用';
      this.messages.fail(assistant.id, code);
      sink({ event: 'message.error', data: { messageId: assistant.id, code, message, requestId } });
    } finally {
      this.streams.delete(assistant.id);
    }
  }
}
