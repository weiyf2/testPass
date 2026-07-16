import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MessageCircle, Plus, Search, X } from 'lucide-react';
import type { Conversation } from '../types';
import { LogoMark } from './LogoMark';

interface Props {
  conversations: Conversation[];
  selectedId: string | null;
  loading: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
  mobileOpen?: boolean;
  onClose?: () => void;
}

type ConversationGroup = { label: string; items: Conversation[] };

function dayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function groupConversations(conversations: Conversation[]): ConversationGroup[] {
  const today = dayStart(new Date());
  const yesterday = today - 86_400_000;
  const todayGroup: ConversationGroup = { label: '今天', items: [] };
  const yesterdayGroup: ConversationGroup = { label: '昨天', items: [] };
  const earlierGroup: ConversationGroup = { label: '更早', items: [] };

  conversations.forEach((conversation) => {
    const timestamp = conversation.updatedAt;
    if (timestamp >= today) todayGroup.items.push(conversation);
    else if (timestamp >= yesterday) yesterdayGroup.items.push(conversation);
    else earlierGroup.items.push(conversation);
  });

  return [todayGroup, yesterdayGroup, earlierGroup].filter((group) => group.items.length > 0);
}

function formatTimestamp(timestamp: number): string {
  if (timestamp >= dayStart(new Date())) {
    return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(timestamp);
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (new Date(timestamp).toDateString() === yesterday.toDateString()) return '昨天';
  const dayBefore = new Date();
  dayBefore.setDate(dayBefore.getDate() - 2);
  if (new Date(timestamp).toDateString() === dayBefore.toDateString()) return '前天';
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(timestamp);
}

export function ConversationList({ conversations, selectedId, loading, onSelect, onCreate, mobileOpen = false, onClose }: Props) {
  const [query, setQuery] = useState('');
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // 抽屉打开时把焦点移入,供键盘与屏幕阅读器用户操作
  useEffect(() => {
    if (mobileOpen) closeButtonRef.current?.focus();
  }, [mobileOpen]);

  useEffect(() => {
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || (!event.ctrlKey && !event.metaKey)) return;
      event.preventDefault();
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return conversations;
    return conversations.filter((conversation) => conversation.title.toLowerCase().includes(keyword));
  }, [conversations, query]);
  const groups = useMemo(() => groupConversations(visible), [visible]);

  return (
    <aside id="conversation-history" className={`conversation-sidebar${mobileOpen ? ' is-open' : ''}`} aria-label="会话列表">
      <div className="sidebar-heading">
        <div className="product-mark"><LogoMark /><h1>工作事项对话智能体</h1></div>
        {onClose ? (
          <button ref={closeButtonRef} className="drawer-close" type="button" onClick={onClose} aria-label="关闭会话列表">
            <X size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <button className="new-conversation" type="button" onClick={onCreate}>
        <Plus size={19} strokeWidth={2} aria-hidden="true" />新建会话
      </button>
      <div className="conversation-search">
        <Search size={18} strokeWidth={1.8} aria-hidden="true" />
        <input
          id="conversation-search"
          ref={searchInputRef}
          type="search"
          placeholder="搜索会话"
          aria-label="搜索会话"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <kbd aria-label="快捷键 Control K"><span>Ctrl</span><span>K</span></kbd>
      </div>
      {loading ? <p className="sidebar-empty">加载中…</p> : visible.length === 0 ? (
        <p className="sidebar-empty">{query ? `没有匹配「${query.trim()}」的会话` : '还没有会话，点击上方新建'}</p>
      ) : (
        <nav className="conversation-nav" aria-label="历史会话">
          {groups.map((group) => (
            <section className="conversation-group" key={group.label} aria-labelledby={`conversation-group-${group.label}`}>
              <h2 id={`conversation-group-${group.label}`}>{group.label}</h2>
              {group.items.map((conversation) => (
                <button
                  className={`conversation-item${conversation.id === selectedId ? ' selected' : ''}`}
                  type="button"
                  key={conversation.id}
                  aria-current={conversation.id === selectedId ? 'page' : undefined}
                  onClick={() => { onSelect(conversation.id); onClose?.(); }}
                >
                  <MessageCircle size={15} strokeWidth={1.8} aria-hidden="true" />
                  <strong>{conversation.title}</strong>
                  <time dateTime={new Date(conversation.updatedAt).toISOString()} title={new Date(conversation.updatedAt).toLocaleString('zh-CN')}>{formatTimestamp(conversation.updatedAt)}</time>
                </button>
              ))}
            </section>
          ))}
        </nav>
      )}
      <div className="sidebar-user" aria-label="当前用户">
        <span className="user-avatar" aria-hidden="true">张</span>
        <span className="user-copy"><strong>张三</strong><small>产品业务部</small></span>
        <ChevronDown size={18} strokeWidth={1.8} aria-hidden="true" />
      </div>
    </aside>
  );
}
