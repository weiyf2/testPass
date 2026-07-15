import type { Conversation } from '../types';

interface Props {
  conversations: Conversation[];
  selectedId: string | null;
  loading: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function ConversationList({ conversations, selectedId, loading, onSelect, onCreate, mobileOpen = false, onClose }: Props) {
  return (
    <aside className={`conversation-sidebar${mobileOpen ? ' is-open' : ''}`} aria-label="会话列表">
      <div className="sidebar-heading">
        <div className="product-mark"><span aria-hidden="true">助</span><h1>工作事项对话智能体</h1></div>
        {onClose ? <button className="drawer-close" type="button" onClick={onClose} aria-label="关闭会话列表">×</button> : null}
      </div>
      <button className="new-conversation" type="button" onClick={onCreate}><span aria-hidden="true">＋</span>新建会话</button>
      <div className="conversation-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="搜索会话" aria-label="搜索会话" disabled title="搜索功能暂未开放" /></div>
      {loading ? <p className="muted">加载中…</p> : conversations.length === 0 ? <p className="muted">还没有会话</p> : (
        <nav className="conversation-nav">
          {conversations.map((conversation) => (
            <button
              className={`conversation-item${conversation.id === selectedId ? ' selected' : ''}`}
              type="button"
              key={conversation.id}
              onClick={() => { onSelect(conversation.id); onClose?.(); }}
            >
              <strong>{conversation.title}</strong>
              <time dateTime={new Date(conversation.updatedAt).toISOString()}>{new Date(conversation.updatedAt).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}</time>
            </button>
          ))}
        </nav>
      )}
      <div className="sidebar-user"><div aria-hidden="true">张</div><span><strong>张三</strong><small>产品法务部</small></span></div>
    </aside>
  );
}
