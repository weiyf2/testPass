import type { AssistantPayload } from '../types';

export function isAssistantPayload(value: unknown): value is AssistantPayload {
  if (!value || typeof value !== 'object' || !('type' in value)) return false;
  const type = (value as { type: unknown }).type;
  return type === 'risk_summary' || type === 'clarification' || type === 'refusal' || type === 'general';
}

export function StructuredAnswer({ payload }: { payload: AssistantPayload }) {
  if (payload.type === 'risk_summary') {
    return (
      <div className="structured-answer risk-summary">
        <section className="answer-conclusion" aria-labelledby="answer-conclusion-title">
          <h3 id="answer-conclusion-title">结论</h3>
          <p>{payload.conclusion}</p>
        </section>
        <section aria-labelledby="answer-risks-title">
          <div className="section-heading"><h3 id="answer-risks-title">风险项</h3><span>{payload.risks.length} 项</span></div>
          <ul className="risk-list">
            {payload.risks.map((risk) => <li key={`${risk.title}-${risk.impact}`}><strong>{risk.title}</strong><p>{risk.impact}</p></li>)}
          </ul>
        </section>
        <section aria-labelledby="answer-confirm-title">
          <h3 id="answer-confirm-title">待确认</h3>
          <ul>{payload.toConfirm.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
        <section aria-labelledby="answer-next-title">
          <h3 id="answer-next-title">下一步</h3>
          <ol>{payload.nextSteps.map((item) => <li key={item}>{item}</li>)}</ol>
        </section>
      </div>
    );
  }

  if (payload.type === 'clarification') {
    return (
      <div className="structured-answer clarification-answer">
        <h3>需要你先确认</h3>
        <ol>{payload.questions.map((question) => <li key={question}>{question}</li>)}</ol>
      </div>
    );
  }

  if (payload.type === 'refusal') {
    return (
      <div className="structured-answer refusal-answer">
        <h3>抱歉，我无法回答该问题</h3>
        <p>{payload.reason}</p>
        <div><strong>我可以继续帮你</strong><p>{payload.offer}</p></div>
      </div>
    );
  }

  return <div className="structured-answer general-answer"><p>{payload.text}</p></div>;
}
