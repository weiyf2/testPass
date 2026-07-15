import type { Env } from '../config/env';
import type { AssistantPayload } from '../types';
import { assistantPayloadSchema } from '../prompt/schema';
import { ProviderError, type GenerateInput, type ModelProvider, type ProviderChunk } from './types';

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
}

function endpoint(baseUrl: string): string {
  const base = (baseUrl.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  if (base.endsWith('/chat/completions')) return base;
  if (base.endsWith('/v1')) return `${base}/chat/completions`;
  return `${base}/v1/chat/completions`;
}

export class OpenAiProvider implements ModelProvider {
  readonly name = 'openai' as const;
  private readonly url: string;

  constructor(private readonly env: Pick<Env, 'MODEL_NAME' | 'OPENAI_API_KEY' | 'OPENAI_BASE_URL'>) {
    this.url = endpoint(env.OPENAI_BASE_URL);
  }

  private headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.env.OPENAI_API_KEY}`
    };
  }

  private async request(body: Record<string, unknown>, signal?: AbortSignal): Promise<Response> {
    const timeout = AbortSignal.timeout(60_000);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    try {
      const response = await fetch(this.url, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(body),
        signal: combined
      });
      if (!response.ok) throw new ProviderError('MODEL_UNAVAILABLE', `模型服务返回 HTTP ${response.status}`);
      return response;
    } catch (error) {
      if (signal?.aborted) throw error;
      if (timeout.aborted) throw new ProviderError('MODEL_TIMEOUT', '模型响应超时');
      if (error instanceof ProviderError) throw error;
      throw new ProviderError('MODEL_UNAVAILABLE', '模型服务暂时不可用');
    }
  }

  private baseBody(input: GenerateInput): Record<string, unknown> {
    return {
      model: this.env.MODEL_NAME,
      messages: [{ role: 'system', content: input.system }, ...input.messages]
    };
  }

  async *generate(input: GenerateInput, signal: AbortSignal): AsyncIterable<ProviderChunk> {
    const response = await this.request({ ...this.baseBody(input), stream: true }, signal);
    if (!response.body) throw new ProviderError('MODEL_UNAVAILABLE', '模型服务未返回流式响应');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      while (!signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let boundary = buffer.indexOf('\n\n');
        while (boundary >= 0) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          for (const line of frame.split('\n')) {
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (!data || data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> };
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) yield { delta };
            } catch {
              throw new ProviderError('MODEL_UNAVAILABLE', '模型流式响应格式无效');
            }
          }
          boundary = buffer.indexOf('\n\n');
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  async finalize(input: GenerateInput): Promise<AssistantPayload> {
    const response = await this.request({
      ...this.baseBody(input),
      stream: false,
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'assistant_payload', strict: true, schema: assistantPayloadSchema }
      }
    });
    const data = await response.json() as ChatCompletionResponse;
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new ProviderError('MODEL_UNAVAILABLE', '模型未返回结构化结果');
    try {
      return JSON.parse(content) as AssistantPayload;
    } catch {
      return {} as AssistantPayload;
    }
  }
}
