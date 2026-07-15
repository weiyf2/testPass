import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import type { AssistantPayload } from '../src/types';
import type { GenerateInput, ModelProvider, ProviderChunk } from '../src/providers/types';
import type { MessageEvent } from '../src/services/messageService';
import { cleanupTestRuntimes, createTestRuntime } from './helpers';

class AbortAwareProvider implements ModelProvider {
  readonly name = 'mock' as const;

  async *generate(_input: GenerateInput, signal: AbortSignal): AsyncIterable<ProviderChunk> {
    yield { delta: '已生成片段' };
    await new Promise<void>((resolve) => {
      if (signal.aborted) resolve();
      else signal.addEventListener('abort', () => resolve(), { once: true });
    });
    if (!signal.aborted) yield { delta: '不应写入的后续片段' };
  }

  async finalize(): Promise<AssistantPayload> {
    return { type: 'general', text: '不应完成' };
  }
}

afterEach(cleanupTestRuntimes);

describe('消息取消契约', () => {
  it('取消后发送 cancelled，保留已生成内容且不再追加后续 delta', async () => {
    const runtime = createTestRuntime({ provider: new AbortAwareProvider() });
    const createdConversation = await request(runtime.app).post('/api/conversations').send({});
    const conversationId = createdConversation.body.conversation.id as string;
    const streamEvents: MessageEvent[] = [];
    let resolveCreated: ((messageId: string) => void) | undefined;
    const createdMessage = new Promise<string>((resolve) => { resolveCreated = resolve; });

    const sending = runtime.messageService.send(
      conversationId,
      '梳理本周发布风险',
      'work-assistant',
      'req_cancel_contract',
      (event) => {
        streamEvents.push(event);
        if (event.event === 'message.created') resolveCreated?.(event.data.messageId);
      }
    );

    const messageId = await createdMessage;
    const cancelled = await request(runtime.app)
      .post(`/api/conversations/${conversationId}/messages/${messageId}/cancel`)
      .send({});
    expect(cancelled.status).toBe(200);
    expect(cancelled.body).toEqual({ ok: true, status: 'cancelled' });

    await sending;

    const eventNames = streamEvents.map((event) => event.event);
    expect(eventNames.at(-1)).toBe('message.cancelled');
    expect(eventNames).not.toContain('message.completed');
    const cancelledIndex = eventNames.indexOf('message.cancelled');
    expect(eventNames.slice(cancelledIndex + 1)).not.toContain('message.delta');

    const persisted = await request(runtime.app)
      .get(`/api/conversations/${conversationId}/messages`);
    const assistant = persisted.body.messages.find(
      (message: { id: string }) => message.id === messageId
    );
    const emittedContent = streamEvents
      .filter((event): event is Extract<MessageEvent, { event: 'message.delta' }> =>
        event.event === 'message.delta'
      )
      .map((event) => event.data.delta)
      .join('');
    expect(assistant).toEqual(expect.objectContaining({
      status: 'cancelled',
      content: emittedContent
    }));
    expect(assistant.content).not.toContain('不应写入的后续片段');
  });
});
