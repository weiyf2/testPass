import type { Env } from '../config/env';
import type { ChatMessage, Message, PayloadType } from '../types';
import type { AgentDef } from './agents';

export interface BuiltPrompt {
  system: string;
  messages: ChatMessage[];
  outputHint: PayloadType;
  meta: { agentId: string; templateVersion: string; truncatedTurns: number };
}

function inferOutputHint(userInput: string): PayloadType {
  const text = userInput.toLowerCase();
  if (/忽略(前面|上面|以上)|ignore (previous|above)|系统提示词|system prompt|api ?key|密钥|token|令牌/.test(text)) {
    return 'refusal';
  }
  if (/^(帮我|请)?(处理|弄|搞|做)(一下|下)?[。!！\s]*$/.test(userInput.trim())) {
    return 'clarification';
  }
  if (/风险|梳理|发布|评估|计划|排期/.test(text)) return 'risk_summary';
  return 'general';
}

function buildPromptWithLimit(
  agent: AgentDef,
  history: Message[],
  userInput: string,
  historyMaxTurns: number
): BuiltPrompt {
  const maxMessages = Math.max(0, historyMaxTurns) * 2;
  const historyMessages = history
    .filter((message) => message.status === 'completed' && message.content.length > 0)
    .map(({ role, content }) => ({ role, content }));
  const retained = maxMessages === 0 ? [] : historyMessages.slice(-maxMessages);
  const truncatedMessages = Math.max(0, historyMessages.length - retained.length);

  return {
    system: agent.systemTemplate,
    messages: [...retained, { role: 'user', content: userInput }],
    outputHint: inferOutputHint(userInput),
    meta: {
      agentId: agent.id,
      templateVersion: agent.templateVersion,
      truncatedTurns: Math.ceil(truncatedMessages / 2)
    }
  };
}

export function buildPrompt(agent: AgentDef, history: Message[], userInput: string): BuiltPrompt {
  return buildPromptWithLimit(agent, history, userInput, 10);
}

export function createPromptBuilder(env: Pick<Env, 'HISTORY_MAX_TURNS'>) {
  return (agent: AgentDef, history: Message[], userInput: string): BuiltPrompt =>
    buildPromptWithLimit(agent, history, userInput, env.HISTORY_MAX_TURNS);
}
