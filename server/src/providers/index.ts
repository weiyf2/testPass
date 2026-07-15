import type { Env } from '../config/env';
import { MockProvider } from './mockProvider';
import { OpenAiProvider } from './openaiProvider';
import type { ModelProvider } from './types';

export function getProvider(env: Env): ModelProvider {
  if (env.MODEL_PROVIDER === 'openai' && env.OPENAI_API_KEY.trim()) {
    return new OpenAiProvider(env);
  }
  if (env.MODEL_PROVIDER === 'openai') {
    console.warn('OPENAI_API_KEY 未配置，已回退到 mock provider');
  }
  return new MockProvider(env);
}

export type { GenerateInput, ModelProvider, ProviderChunk } from './types';
