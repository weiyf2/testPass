import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AppRuntime } from '../src/app';
import { createApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import type { ModelProvider } from '../src/providers/types';

export interface SseEvent {
  event: string;
  data: Record<string, unknown>;
}

const runtimes: AppRuntime[] = [];
const databaseFiles: string[] = [];

export function createTestRuntime(options: {
  databasePath?: string;
  env?: NodeJS.ProcessEnv;
  provider?: ModelProvider;
} = {}): AppRuntime {
  const databasePath = options.databasePath ?? ':memory:';
  const runtime = createApp(
    loadEnv({
      DB_PATH: databasePath,
      MODEL_PROVIDER: 'mock',
      STREAM_DELAY_MS: '0',
      ...options.env
    }),
    { provider: options.provider }
  );
  runtimes.push(runtime);
  return runtime;
}

export function createTemporaryDatabasePath(): string {
  const file = path.join(os.tmpdir(), `test-pass-${randomUUID()}.db`);
  databaseFiles.push(file);
  return file;
}

export function closeRuntime(runtime: AppRuntime): void {
  runtime.db.close();
  const index = runtimes.indexOf(runtime);
  if (index >= 0) runtimes.splice(index, 1);
}

export function cleanupTestRuntimes(): void {
  for (const runtime of runtimes.splice(0)) runtime.db.close();
  for (const file of databaseFiles.splice(0)) {
    for (const suffix of ['', '-shm', '-wal']) {
      const candidate = `${file}${suffix}`;
      if (fs.existsSync(candidate)) fs.unlinkSync(candidate);
    }
  }
}

export function parseSse(text: string): SseEvent[] {
  return text
    .trim()
    .split(/\r?\n\r?\n/)
    .filter(Boolean)
    .map((frame) => {
      const lines = frame.split(/\r?\n/);
      const event = lines.find((line) => line.startsWith('event: '))?.slice(7) ?? '';
      const data = lines.find((line) => line.startsWith('data: '))?.slice(6) ?? '{}';
      return { event, data: JSON.parse(data) as Record<string, unknown> };
    });
}
