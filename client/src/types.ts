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
  role: 'user' | 'assistant';
  content: string;
  status: 'pending' | 'streaming' | 'completed' | 'cancelled' | 'failed';
  payload: unknown | null;
  agentId: string | null;
  errorCode: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface ApiErrorBody {
  error: { code: string; message: string; requestId: string };
}
