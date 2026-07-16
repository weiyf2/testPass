import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown, CircleHelp, ClipboardCheck, FileCheck2, ListChecks, Minus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { PublicAgent } from '../types';
import { LogoMark } from './LogoMark';

function InfoList({ items, icon }: { items: string[]; icon: ReactNode }) {
  return <ul>{items.map((item) => <li key={item}><span aria-hidden="true">{icon}</span>{item}</li>)}</ul>;
}

export function AgentInfo({ agent, mobile = false }: { agent: PublicAgent | null; mobile?: boolean }) {
  const [open, setOpen] = useState(false);

  const content = agent ? (
    <div className="agent-content">
      <div className="agent-identity"><LogoMark /><span><strong>{agent.name}</strong><small>专注工作事项分析与管理</small></span></div>
      <section><h3>目标</h3><p>{agent.goal}</p></section>
      <section><h3>能力</h3><InfoList items={agent.capabilities} icon={<ListChecks size={16} strokeWidth={1.8} />} /></section>
      <section><h3>适用边界</h3><InfoList items={agent.boundaries} icon={<CircleHelp size={16} strokeWidth={1.8} />} /></section>
      <section><h3>输出类型</h3><InfoList items={agent.outputFormats} icon={<FileCheck2 size={16} strokeWidth={1.8} />} /></section>
    </div>
  ) : <p className="muted">智能体信息暂不可用</p>;

  if (mobile) {
    return (
      <Collapsible.Root className="mobile-agent-info" open={open} onOpenChange={setOpen}>
        <Collapsible.Trigger asChild>
          <button type="button">
            <span><ClipboardCheck size={17} strokeWidth={1.8} aria-hidden="true" />智能体说明</span>
            <ChevronDown className="mobile-agent-chevron" size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </Collapsible.Trigger>
        <Collapsible.Content>{content}</Collapsible.Content>
      </Collapsible.Root>
    );
  }

  return <aside className="agent-panel" aria-label="智能体说明"><h2><Minus size={16} strokeWidth={1.8} aria-hidden="true" />智能体说明</h2>{content}</aside>;
}
