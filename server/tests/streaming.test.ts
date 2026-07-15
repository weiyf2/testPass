import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { isAssistantPayload } from '../src/prompt/validate';
import { cleanupTestRuntimes, createTestRuntime, parseSse } from './helpers';

afterEach(cleanupTestRuntimes);

async function createConversation(app: ReturnType<typeof createTestRuntime>['app']): Promise<string> {
  const response = await request(app).post('/api/conversations').send({});
  expect(response.status).toBe(201);
  return response.body.conversation.id as string;
}

describe('SSE 流式消息契约', () => {
  it('发送风险梳理请求时返回 delta 和唯一 completed，并将有效 payload 落库', async () => {
    const runtime = createTestRuntime();
    const conversationId = await createConversation(runtime.app);

    const response = await request(runtime.app)
      .post(`/api/conversations/${conversationId}/messages`)
      .send({ content: '梳理本周发布风险', agentId: 'work-assistant' });

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/event-stream');
    expect(response.headers['cache-control']).toBe('no-cache');

    const streamEvents = parseSse(response.text);
    const created = streamEvents.filter((item) => item.event === 'message.created');
    const deltas = streamEvents.filter((item) => item.event === 'message.delta');
    const completed = streamEvents.filter((item) => item.event === 'message.completed');

    expect(created).toHaveLength(1);
    expect(deltas.length).toBeGreaterThanOrEqual(1);
    expect(completed).toHaveLength(1);
    expect(completed[0]?.data.messageId).toBe(created[0]?.data.messageId);
    expect(completed[0]?.data.payload).toEqual(expect.objectContaining({ type: 'risk_summary' }));
    expect(isAssistantPayload(completed[0]?.data.payload)).toBe(true);

    const persisted = await request(runtime.app)
      .get(`/api/conversations/${conversationId}/messages`);
    const assistant = persisted.body.messages.find(
      (message: { id: string }) => message.id === created[0]?.data.messageId
    );
    const streamedContent = deltas.map((item) => item.data.delta).join('');
    expect(assistant).toEqual(expect.objectContaining({
      role: 'assistant',
      status: 'completed',
      content: streamedContent,
      payload: completed[0]?.data.payload
    }));
    expect(isAssistantPayload(assistant.payload)).toBe(true);
  });

  it('模糊请求稳定返回包含 1 至 3 个问题的 clarification payload', async () => {
    const runtime = createTestRuntime();
    const conversationId = await createConversation(runtime.app);

    const response = await request(runtime.app)
      .post(`/api/conversations/${conversationId}/messages`)
      .send({ content: '帮我处理一下', agentId: 'work-assistant' });
    const completed = parseSse(response.text).find((item) => item.event === 'message.completed');
    const payload = completed?.data.payload as { type?: string; questions?: unknown[] } | undefined;

    expect(payload?.type).toBe('clarification');
    expect(payload?.questions?.length).toBeGreaterThanOrEqual(1);
    expect(payload?.questions?.length).toBeLessThanOrEqual(3);
    expect(isAssistantPayload(payload)).toBe(true);
  });

  it('并发发送的两条消息使用独立 messageId 且均能完成', async () => {
    const runtime = createTestRuntime();
    const conversationId = await createConversation(runtime.app);

    const responses = await Promise.all([
      request(runtime.app)
        .post(`/api/conversations/${conversationId}/messages`)
        .send({ content: '梳理本周发布风险', agentId: 'work-assistant' }),
      request(runtime.app)
        .post(`/api/conversations/${conversationId}/messages`)
        .send({ content: '整理下周排期风险', agentId: 'work-assistant' })
    ]);
    const completed = responses.map((response) =>
      parseSse(response.text).find((item) => item.event === 'message.completed')
    );

    expect(completed.every(Boolean)).toBe(true);
    expect(new Set(completed.map((item) => item?.data.messageId)).size).toBe(2);

    const persisted = await request(runtime.app)
      .get(`/api/conversations/${conversationId}/messages`);
    expect(persisted.body.messages.filter(
      (message: { role: string; status: string }) =>
        message.role === 'assistant' && message.status === 'completed'
    )).toHaveLength(2);
  });
});
