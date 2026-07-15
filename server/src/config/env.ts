import fs from 'node:fs';
import path from 'node:path';

export type ModelProviderName = 'mock' | 'openai';

export interface Env {
  PORT: number;
  MODEL_PROVIDER: ModelProviderName;
  MODEL_NAME: string;
  OPENAI_API_KEY: string;
  OPENAI_BASE_URL: string;
  HISTORY_MAX_TURNS: number;
  STREAM_DELAY_MS: number;
  DB_PATH: string;
}

function workspaceRoot(): string {
  const cwd = process.cwd();
  return path.basename(cwd).toLowerCase() === 'server' ? path.resolve(cwd, '..') : cwd;
}

function loadDotEnvIfPresent(): void {
  const root = workspaceRoot();
  const candidates = [path.join(process.cwd(), '.env'), path.join(root, '.env')];
  const envPath = candidates.find((candidate) => fs.existsSync(candidate));
  if (!envPath) return;

  const loader = (process as NodeJS.Process & { loadEnvFile?: (filePath?: string) => void }).loadEnvFile;
  if (loader) loader(envPath);
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  loadDotEnvIfPresent();
  const provider = source.MODEL_PROVIDER === 'openai' ? 'openai' : 'mock';
  const configuredPath = source.DB_PATH ?? './data/app.db';
  const dbPath = configuredPath === ':memory:'
    ? configuredPath
    : path.resolve(workspaceRoot(), configuredPath.replace(/^\.\//, ''));

  return {
    PORT: positiveInt(source.PORT, 8787) || 8787,
    MODEL_PROVIDER: provider,
    MODEL_NAME: source.MODEL_NAME ?? 'gpt-4o-mini',
    OPENAI_API_KEY: source.OPENAI_API_KEY ?? '',
    OPENAI_BASE_URL: source.OPENAI_BASE_URL ?? '',
    HISTORY_MAX_TURNS: positiveInt(source.HISTORY_MAX_TURNS, 10),
    STREAM_DELAY_MS: positiveInt(source.STREAM_DELAY_MS, 12),
    DB_PATH: dbPath
  };
}
