import { useEffect, useState } from 'react';
import { apiClient } from './api/client';
import { ConversationList } from './components/ConversationList';
import { EmptyState } from './components/EmptyState';
import { useConversations } from './hooks/useConversations';
import type { Message } from './types';

export function App() {
  const { conversations, selectedId, setSelectedId, loading, error, createConversation } = useConversations();
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageLoading, setMessageLoading] = useState(false);

  useEffect(() => {
    if (!selectedId) { setMessages([]); return; }
    setMessageLoading(true);
    void apiClient.listMessages(selectedId)
      .then((result) => setMessages(result.messages))
      .catch(() => setMessages([]))
      .finally(() => setMessageLoading(false));
  }, [selectedId]);

  return (
    <main className="app-shell">
      <ConversationList conversations={conversations} selectedId={selectedId} loading={loading} onSelect={setSelectedId} onCreate={() => void createConversation()} />
      <section className="chat-main" aria-live="polite">
        <header className="chat-header"><span className="status-dot" /> <span>{selectedId ? '当前会话' : '准备开始'}</span></header>
        {error ? <div className="error-banner" role="alert">{error}</div> : null}
        {!selectedId ? <EmptyState /> : messageLoading ? <EmptyState message="正在读取历史消息…" /> : messages.length === 0 ? <EmptyState message="这是一个新的会话。输入工作事项，开始梳理。" /> : (
          <div className="message-preview">已加载 {messages.length} 条消息</div>
        )}
        <div className="composer-placeholder">阶段 B 将在这里提供消息输入与流式回复。</div>
      </section>
      <aside className="agent-panel">
        <span className="eyebrow">AGENT PROFILE</span>
        <h2>工作事项助手</h2>
        <p>帮助你梳理发布风险、拆解任务并澄清待办。</p>
        <dl><dt>能力</dt><dd>风险梳理、任务拆解、进度沟通</dd><dt>边界</dt><dd>不执行真实操作，不泄露系统配置。</dd></dl>
      </aside>
    </main>
  );
}
