import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../types';
import { EmptyState } from './EmptyState';
import { MessageBubble } from './MessageBubble';

interface Props {
  messages: ChatMessage[];
  loading: boolean;
  onRetry: (messageId: string) => void;
  onSuggest?: (text: string) => void;
}

const SUGGESTIONS = [
  '帮我梳理本周发布风险',
  '帮我拆解一个新功能上线前的准备任务',
  '整理一份周报的关键要点'
];

function HistorySkeleton() {
  return (
    <div className="history-skeleton" aria-hidden="true">
      <div className="skeleton-row user"><div className="skeleton-block skeleton-bubble" /></div>
      <div className="skeleton-row"><div className="skeleton-block skeleton-avatar" /><div className="skeleton-block skeleton-bubble" /></div>
      <div className="skeleton-row user"><div className="skeleton-block skeleton-bubble" /></div>
      <div className="skeleton-row"><div className="skeleton-block skeleton-avatar" /><div className="skeleton-block skeleton-bubble" /></div>
    </div>
  );
}

export function MessageList({ messages, loading, onRetry, onSuggest }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const shouldFollowRef = useRef(true);
  const [showJump, setShowJump] = useState(false);

  useEffect(() => {
    const list = listRef.current;
    if (list && shouldFollowRef.current) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const trackScroll = () => {
    const list = listRef.current;
    if (!list) return;
    const following = list.scrollHeight - list.scrollTop - list.clientHeight < 96;
    shouldFollowRef.current = following;
    setShowJump(!following);
  };

  const jumpToLatest = () => {
    const list = listRef.current;
    if (!list) return;
    shouldFollowRef.current = true;
    setShowJump(false);
    list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  };

  return (
    <div className="message-viewport">
      <h2 className="sr-only">对话消息</h2>
      <div className="message-list" ref={listRef} onScroll={trackScroll} aria-busy={loading}>
        {loading ? <HistorySkeleton /> : messages.length === 0 ? (
          onSuggest ? (
            <EmptyState
              title="今天想梳理什么工作事项？"
              message="我可以帮您梳理工作事项、分析风险、制定计划，提升工作效率"
              suggestions={SUGGESTIONS}
              onSuggest={onSuggest}
            />
          ) : (
            <EmptyState title="开始你的第一段对话" message="在左侧新建一个会话，然后描述你的工作事项。" />
          )
        ) : messages.map((message) => <MessageBubble key={message.id} message={message} onRetry={onRetry} />)}
      </div>
      {showJump && messages.length > 0 ? (
        <button className="jump-latest" type="button" onClick={jumpToLatest}>
          <span aria-hidden="true">↓</span>回到最新消息
        </button>
      ) : null}
      <p className="sr-only" role="status" aria-live="polite">{announcement(messages)}</p>
    </div>
  );
}

const STATUS_ANNOUNCEMENTS: Partial<Record<ChatMessage['status'], string>> = {
  streaming: '助手正在生成回复',
  completed: '回复已完成',
  cancelled: '生成已取消',
  failed: '生成失败，可以重试'
};

function announcement(messages: ChatMessage[]): string {
  const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant');
  return lastAssistant ? STATUS_ANNOUNCEMENTS[lastAssistant.status] ?? '' : '';
}
