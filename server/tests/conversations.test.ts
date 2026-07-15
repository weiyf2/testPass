import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import {
  cleanupTestRuntimes,
  closeRuntime,
  createTemporaryDatabasePath,
  createTestRuntime
} from './helpers';

afterEach(cleanupTestRuntimes);

describe('会话持久化契约', () => {
  it('创建会话后可列出，并在重开数据库后仍然存在', async () => {
    const databasePath = createTemporaryDatabasePath();
    const firstRuntime = createTestRuntime({ databasePath });

    const created = await request(firstRuntime.app)
      .post('/api/conversations')
      .send({ title: '供应商合同风险分析', agentId: 'work-assistant' });

    expect(created.status).toBe(201);
    expect(created.body.conversation).toEqual(expect.objectContaining({
      id: expect.stringMatching(/^c_/),
      title: '供应商合同风险分析',
      agentId: 'work-assistant'
    }));

    const conversationId = created.body.conversation.id as string;
    const listed = await request(firstRuntime.app).get('/api/conversations');
    expect(listed.status).toBe(200);
    expect(listed.body.conversations).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: conversationId })])
    );

    closeRuntime(firstRuntime);
    const reopenedRuntime = createTestRuntime({ databasePath });
    const listedAfterReopen = await request(reopenedRuntime.app).get('/api/conversations');
    expect(listedAfterReopen.status).toBe(200);
    expect(listedAfterReopen.body.conversations).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: conversationId })])
    );
  });
});
