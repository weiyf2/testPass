import { useState } from 'react';
import type { PublicAgent } from '../types';

export function AgentInfo({ agent, mobile = false }: { agent: PublicAgent | null; mobile?: boolean }) {
  const [open, setOpen] = useState(false);

  const content = agent ? (
    <div className="agent-content">
      <div className="agent-identity"><div aria-hidden="true">助</div><span><strong>{agent.name}</strong><small>专注工作事项分析与梳理</small></span></div>
      <section><h3>目标</h3><p>{agent.goal}</p></section>
      <section><h3>能力</h3><ul>{agent.capabilities.map((item) => <li key={item}>{item}</li>)}</ul></section>
      <section><h3>适用边界</h3><ul>{agent.boundaries.map((item) => <li key={item}>{item}</li>)}</ul></section>
      <section><h3>输出类型</h3><ul>{agent.outputFormats.map((item) => <li key={item}>{item}</li>)}</ul></section>
    </div>
  ) : <p className="muted">智能体信息暂不可用</p>;

  if (mobile) {
    return (
      <div className="mobile-agent-info">
        <button type="button" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
          <span>智能体说明</span><span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
        {open ? content : null}
      </div>
    );
  }

  return <aside className="agent-panel" aria-label="智能体说明"><h2>智能体说明</h2>{content}</aside>;
}
