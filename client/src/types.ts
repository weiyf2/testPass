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

export type ChatStatus = Message['status'] | 'sending' | 'retryable';

export interface ChatMessage extends Omit<Message, 'status'> {
  status: ChatStatus;
}

export interface RiskSummaryPayload {
  type: 'risk_summary';
  conclusion: string;
  risks: Array<{ title: string; impact: string }>;
  toConfirm: string[];
  nextSteps: string[];
}

export interface ClarificationPayload {
  type: 'clarification';
  questions: string[];
}

export interface RefusalPayload {
  type: 'refusal';
  reason: string;
  offer: string;
}

export interface GeneralPayload {
  type: 'general';
  text: string;
}

export type AssistantPayload = RiskSummaryPayload | ClarificationPayload | RefusalPayload | GeneralPayload;

export interface PublicAgent {
  id: string;
  name: string;
  goal: string;
  capabilities: string[];
  outputFormats: string[];
  boundaries: string[];
}

export interface ApiErrorBody {
  error: { code: string; message: string; requestId: string };
}
