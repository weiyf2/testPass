import { ApiError } from './client';
import type { ApiErrorBody } from '../types';

export interface SseEvent<T = unknown> {
  event: string;
  data: T;
}

interface StreamOptions {
  url: string;
  body: unknown;
  signal: AbortSignal;
  onEvent: (event: SseEvent) => void;
}

function parseFrame(frame: string): SseEvent | null {
  let event = 'message';
  const dataLines: string[] = [];

  for (const line of frame.split(/\r?\n/)) {
    if (!line || line.startsWith(':')) continue;
    if (line.startsWith('event:')) event = line.slice(6).trim();
    if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
  }

  if (dataLines.length === 0) return null;
  const raw = dataLines.join('\n');
  return { event, data: JSON.parse(raw) as unknown };
}

export async function postSse({ url, body, signal, onEvent }: StreamOptions): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null) as ApiErrorBody | null;
    throw new ApiError(
      error?.error.message ?? '消息发送失败',
      error?.error.code ?? 'INTERNAL',
      error?.error.requestId ?? ''
    );
  }
  if (!response.body) throw new ApiError('浏览器无法读取流式响应', 'STREAM_UNAVAILABLE', '');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, '\n');
    const frames = buffer.split('\n\n');
    buffer = frames.pop() ?? '';
    for (const frame of frames) {
      const parsed = parseFrame(frame);
      if (parsed) onEvent(parsed);
    }
    if (done) break;
  }

  const last = parseFrame(buffer.trim());
  if (last) onEvent(last);
}
