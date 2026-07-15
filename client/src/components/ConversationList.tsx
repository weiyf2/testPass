import type { Conversation } from '../types';

interface Props {
  conversations: Conversation[];
  selectedId: string | null;
  loading: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
}

export function ConversationList({ conversations, selectedId, loading, onSelect, onCreate }: Props) {
  return (
    <aside className="conversation-sidebar" aria-label="会话列表">
      <div className="sidebar-heading">
        <div>
          <span className="eyebrow">WORK ASSISTANT</span>
          <h1>工作事项</h1>
        </div>
        <button className="icon-button" type="button" onClick={onCreate} aria-label="新建会话">+</button>
      </div>
      <button className="new-conversation" type="button" onClick={onCreate}>新建会话</button>
      {loading ? <p className="muted">加载中…</p> : conversations.length === 0 ? <p className="muted">还没有会话</p> : (
        <nav className="conversation-nav">
          {conversations.map((conversation) => (
            <button
              className={`conversation-item${conversation.id === selectedId ? ' selected' : ''}`}
              type="button"
              key={conversation.id}
              onClick={() => onSelect(conversation.id)}
            >
              <strong>{conversation.title}</strong>
              <span>{new Date(conversation.updatedAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric' })}</span>
            </button>
          ))}
        </nav>
      )}
    </aside>
  );
}
