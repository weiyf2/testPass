import type { ApiErrorBody, Conversation, Message, PublicAgent } from '../types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly requestId: string
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init
  });
  const data = await response.json() as T | ApiErrorBody;
  if (!response.ok) {
    const body = data as ApiErrorBody;
    throw new ApiError(body.error?.message ?? '请求失败', body.error?.code ?? 'INTERNAL', body.error?.requestId ?? '');
  }
  return data as T;
}

export const apiClient = {
  listConversations: () => request<{ conversations: Conversation[] }>('/api/conversations'),
  createConversation: (input: { title?: string; agentId?: string } = {}) => request<{ conversation: Conversation }>('/api/conversations', {
    method: 'POST', body: JSON.stringify(input)
  }),
  listMessages: (conversationId: string) => request<{ messages: Message[] }>(`/api/conversations/${conversationId}/messages`),
  listAgents: () => request<{ agents: PublicAgent[] }>('/api/agents'),
  cancelMessage: (conversationId: string, messageId: string) => request<{ ok: true; status: 'cancelled' }>(
    `/api/conversations/${conversationId}/messages/${messageId}/cancel`, { method: 'POST' }
  )
};
