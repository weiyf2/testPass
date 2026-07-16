import { useEffect, useMemo, useState } from 'react';
import { History, Menu } from 'lucide-react';
import { apiClient } from './api/client';
import { AgentInfo } from './components/AgentInfo';
import { Composer } from './components/Composer';
import { ConversationList } from './components/ConversationList';
import { ErrorBanner } from './components/ErrorBanner';
import { LogoMark } from './components/LogoMark';
import { MessageList } from './components/MessageList';
import { useChat } from './hooks/useChat';
import { useConversations } from './hooks/useConversations';
import type { PublicAgent } from './types';

export function App() {
  const { conversations, selectedId, setSelectedId, loading, error, createConversation } = useConversations();
  const chat = useChat(selectedId);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [agent, setAgent] = useState<PublicAgent | null>(null);
  const selectedConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === selectedId) ?? null,
    [conversations, selectedId]
  );

  useEffect(() => {
    void apiClient.listAgents().then((result) => setAgent(result.agents[0] ?? null)).catch(() => setAgent(null));
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const create = async () => {
    await createConversation();
    setDrawerOpen(false);
  };

  const showHistory = () => {
    if (window.matchMedia('(max-width: 860px)').matches) {
      setDrawerOpen(true);
      return;
    }
    document.getElementById('conversation-search')?.focus();
  };

  return (
    <main className="app-shell">
      <div className="ambient-background" aria-hidden="true"><span /><span /><span /></div>
      {drawerOpen ? <button className="drawer-backdrop" type="button" aria-label="关闭会话列表" onClick={() => setDrawerOpen(false)} /> : null}
      <ConversationList
        conversations={conversations}
        selectedId={selectedId}
        loading={loading}
        onSelect={setSelectedId}
        onCreate={() => void create()}
        mobileOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
      <section className="chat-main" aria-label="对话主区">
        <header className="chat-header">
          <button className="menu-button" type="button" onClick={() => setDrawerOpen(true)} aria-label="打开会话列表">
            <Menu size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <LogoMark className="header-agent" />
          <div className="header-copy">
            <strong>{selectedConversation?.title ?? '新会话'}</strong>
            <span><i className={`presence-dot${chat.busy ? ' busy' : ''}`} aria-hidden="true" />{chat.busy ? '正在生成回复' : '在线 · 可随时开始'}</span>
          </div>
          <button className="history-link" type="button" onClick={showHistory} aria-label="查看历史会话">
            <History size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>历史记录</span>
          </button>
        </header>
        <AgentInfo agent={agent} mobile />
        {error || chat.error ? (
          <div className="error-banner-slot">
            {error ? <ErrorBanner message={error} /> : null}
            {chat.error ? <ErrorBanner message={chat.error} onDismiss={chat.clearError} /> : null}
          </div>
        ) : null}
        <MessageList
          messages={chat.messages}
          loading={chat.loading}
          onRetry={(messageId) => void chat.retry(messageId)}
          onSuggest={selectedId ? (text) => void chat.send(text) : undefined}
        />
        <Composer
          busy={chat.busy}
          disabled={!selectedId}
          onSend={chat.send}
          onCancel={chat.cancel}
          onValidationError={chat.reportError}
        />
      </section>
      <AgentInfo agent={agent} />
    </main>
  );
}
