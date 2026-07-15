export type AgentId = 'work-assistant';

export type MessageRole = 'user' | 'assistant';
export type MessageStatus = 'pending' | 'streaming' | 'completed' | 'cancelled' | 'failed';

export interface ChatMessage {
  role: MessageRole;
  content: string;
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

export type AssistantPayload =
  | RiskSummaryPayload
  | ClarificationPayload
  | RefusalPayload
  | GeneralPayload;
export type PayloadType = AssistantPayload['type'];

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
  payload: AssistantPayload | null;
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
