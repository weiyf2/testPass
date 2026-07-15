import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import type { AssistantPayload } from '../src/types';
import { ProviderError, type GenerateInput, type ModelProvider, type ProviderChunk } from '../src/providers/types';
import { cleanupTestRuntimes, createTestRuntime, parseSse } from './helpers';

class FailingProvider implements ModelProvider {
  readonly name = 'mock' as const;

  async *generate(_input: GenerateInput, _signal: AbortSignal): AsyncIterable<ProviderChunk> {
    throw new ProviderError('MODEL_UNAVAILABLE', '测试模型暂时不可用');
  }

  async finalize(): Promise<AssistantPayload> {
    throw new Error('provider 抛错后不应执行 finalize');
  }
}

afterEach(cleanupTestRuntimes);

describe('Provider 错误契约', () => {
  it('通过 SSE 返回 MODEL_UNAVAILABLE，并将 assistant 标记为 failed', async () => {
    const runtime = createTestRuntime({ provider: new FailingProvider() });
    const createdConversation = await request(runtime.app).post('/api/conversations').send({});
    const conversationId = createdConversation.body.conversation.id as string;

    const response = await request(runtime.app)
      .post(`/api/conversations/${conversationId}/messages`)
      .send({ content: '梳理发布风险', agentId: 'work-assistant' });
    const streamEvents = parseSse(response.text);
    const created = streamEvents.find((event) => event.event === 'message.created');
    const errors = streamEvents.filter((event) => event.event === 'message.error');

    expect(response.status).toBe(200);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.data).toEqual(expect.objectContaining({
      messageId: created?.data.messageId,
      code: 'MODEL_UNAVAILABLE',
      message: '测试模型暂时不可用',
      requestId: expect.stringMatching(/^req_[0-9a-f]{8}$/)
    }));
    expect(streamEvents.some((event) => event.event === 'message.completed')).toBe(false);

    const persisted = await request(runtime.app)
      .get(`/api/conversations/${conversationId}/messages`);
    const assistant = persisted.body.messages.find(
      (message: { id: string }) => message.id === created?.data.messageId
    );
    expect(assistant).toEqual(expect.objectContaining({
      role: 'assistant',
      status: 'failed',
      errorCode: 'MODEL_UNAVAILABLE',
      content: ''
    }));
  });
});
