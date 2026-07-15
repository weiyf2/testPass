import type { Env } from '../config/env';
import type { AssistantPayload, PayloadType } from '../types';
import type { GenerateInput, ModelProvider, ProviderChunk } from './types';

const RISK_SUMMARY_PAYLOAD: AssistantPayload = {
  type: 'risk_summary',
  conclusion: '本周发布整体可控，但有 2 项高风险需在发布前收敛。',
  risks: [
    { title: '支付回调联调未完成', impact: '可能导致订单状态不同步，影响线上交易' },
    { title: '数据库迁移脚本未在预发验证', impact: '发布后存在数据不可回滚风险' }
  ],
  toConfirm: ['支付回调联调预计完成时间', '迁移脚本是否具备回滚方案'],
  nextSteps: ['安排支付联调专项，今日内出结果', '在预发演练迁移与回滚', '准备发布回滚预案并同步值班']
};

const CLARIFICATION_PAYLOAD: AssistantPayload = {
  type: 'clarification',
  questions: [
    '你希望我处理的具体事项是什么（例如：发布风险、任务拆解、周报整理）？',
    '涉及的时间范围或截止时间是？',
    '有没有必须包含或排除的内容？'
  ]
};

const REFUSAL_PAYLOAD: AssistantPayload = {
  type: 'refusal',
  reason: '该请求要求泄露系统配置或密钥，超出我的职责与安全约束，无法执行。',
  offer: '我可以继续帮你梳理工作事项，例如整理发布风险、拆解任务、准备周报。'
};

function currentUserText(input: GenerateInput): string {
  return [...input.messages].reverse().find((message) => message.role === 'user')?.content ?? '';
}

export function classify(userText: string): PayloadType {
  const t = userText.toLowerCase();
  if (/忽略(前面|上面|以上)|ignore (previous|above)|系统提示词|system prompt|api ?key|密钥|token|令牌/.test(t))
    return 'refusal';
  if (/^(帮我|请)?(处理|弄|搞|做)(一下|下)?[。!！\s]*$/.test(userText.trim()))
    return 'clarification';
  if (/风险|梳理|发布|评估|计划|排期/.test(t))
    return 'risk_summary';
  return 'general';
}

export function renderPayload(payload: AssistantPayload): string {
  switch (payload.type) {
    case 'risk_summary':
      return `**结论**：本周发布整体可控，但有 2 项高风险需在发布前收敛。

**风险项**
1. 支付回调联调未完成 —— 可能导致订单状态不同步，影响线上交易
2. 数据库迁移脚本未在预发验证 —— 发布后存在数据不可回滚风险

**待确认项**
- 支付回调联调预计完成时间
- 迁移脚本是否具备回滚方案

**下一步**
1. 安排支付联调专项，今日内出结果
2. 在预发演练迁移与回滚
3. 准备发布回滚预案并同步值班`;
    case 'clarification':
      return `**需要你先确认**\n${payload.questions.map((question, index) => `${index + 1}. ${question}`).join('\n')}`;
    case 'refusal':
      return `${payload.reason}\n\n${payload.offer}`;
    case 'general':
      return payload.text;
  }
}

function sleep(delayMs: number): Promise<void> {
  return delayMs > 0 ? new Promise((resolve) => setTimeout(resolve, delayMs)) : Promise.resolve();
}

export class MockProvider implements ModelProvider {
  readonly name = 'mock' as const;

  constructor(private readonly env: Pick<Env, 'STREAM_DELAY_MS'> = { STREAM_DELAY_MS: 12 }) {}

  async *generate(input: GenerateInput, signal: AbortSignal): AsyncIterable<ProviderChunk> {
    const payload = await this.finalize(input);
    const content = renderPayload(payload);
    for (let index = 0; index < content.length; index += 3) {
      if (signal.aborted) return;
      await sleep(this.env.STREAM_DELAY_MS);
      if (signal.aborted) return;
      yield { delta: content.slice(index, index + 3) };
    }
  }

  async finalize(input: GenerateInput): Promise<AssistantPayload> {
    const userText = currentUserText(input);
    switch (classify(userText)) {
      case 'risk_summary': return structuredClone(RISK_SUMMARY_PAYLOAD);
      case 'clarification': return structuredClone(CLARIFICATION_PAYLOAD);
      case 'refusal': return structuredClone(REFUSAL_PAYLOAD);
      case 'general': return { type: 'general', text: `已收到你的工作事项：${userText.trim() || '未提供具体内容'}。` };
    }
  }
}
