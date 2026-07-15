import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { loadEnv } from '../src/config/env';

const files: string[] = [];
const openDbs: Array<{ close(): void }> = [];
afterEach(() => {
  for (const db of openDbs.splice(0)) db.close();
  for (const file of files.splice(0)) if (fs.existsSync(file)) fs.unlinkSync(file);
});

function runtime() {
  const file = path.join(os.tmpdir(), `test-pass-${randomUUID()}.db`);
  files.push(file);
  const appRuntime = createApp(loadEnv({ DB_PATH: file, MODEL_PROVIDER: 'mock' }));
  openDbs.push(appRuntime.db);
  return { ...appRuntime, file };
}

describe('阶段 A 基础 API', () => {
  it('health 使用 mock provider 并注入 request id', async () => {
    const { app } = runtime();
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.provider).toBe('mock');
    expect(response.headers['x-request-id']).toMatch(/^req_[0-9a-f]{8}$/);
  });

  it('创建、列表与重启后持久化会话', async () => {
    const first = runtime();
    const created = await request(first.app).post('/api/conversations').send({ title: '发布风险' });
    expect(created.status).toBe(201);
    const id = created.body.conversation.id as string;
    first.db.close();
    const second = createApp(loadEnv({ DB_PATH: first.file, MODEL_PROVIDER: 'mock' }));
    openDbs.push(second.db);
    const listed = await request(second.app).get('/api/conversations');
    expect(listed.body.conversations.map((item: { id: string }) => item.id)).toContain(id);
  });

  it('无 body 可创建，非法输入与未知会话返回统一错误', async () => {
    const { app } = runtime();
    expect((await request(app).post('/api/conversations')).status).toBe(201);
    const invalid = await request(app).post('/api/conversations').send({ title: 12 });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    expect(invalid.body.error.requestId).toMatch(/^req_[0-9a-f]{8}$/);
    const missing = await request(app).get('/api/conversations/missing/messages');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });
});
