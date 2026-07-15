export type AgentId = 'work-assistant';

export type MessageRole = 'user' | 'assistant';
export type MessageStatus = 'pending' | 'streaming' | 'completed' | 'cancelled' | 'failed';

export interface Conversation {
  id: string;
  title: string;
  agentId: string;
  createdAt: number;
  updatedAt: number;
}

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  status: MessageStatus;
  payload: unknown | null;
  agentId: string | null;
  errorCode: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface PublicAgent {
  id: string;
  name: string;
  goal: string;
  capabilities: string[];
  outputFormats: string[];
  boundaries: string[];
}
