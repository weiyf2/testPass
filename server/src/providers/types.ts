import type { AssistantPayload, ChatMessage, PayloadType } from '../types';
import type { ErrorCode } from '../middleware/errorHandler';

export interface GenerateInput {
  system: string;
  messages: ChatMessage[];
  agentId: string;
  outputHint: PayloadType;
}

export interface ProviderChunk {
  delta: string;
}

export interface ModelProvider {
  readonly name: 'mock' | 'openai';
  generate(input: GenerateInput, signal: AbortSignal): AsyncIterable<ProviderChunk>;
  finalize(input: GenerateInput): Promise<AssistantPayload>;
}

export class ProviderError extends Error {
  constructor(readonly code: Extract<ErrorCode, 'MODEL_UNAVAILABLE' | 'MODEL_TIMEOUT'>, message: string) {
    super(message);
    this.name = 'ProviderError';
  }
}
