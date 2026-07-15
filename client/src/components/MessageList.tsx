import { useEffect, useRef } from 'react';
import type { ChatMessage } from '../types';
import { EmptyState } from './EmptyState';
import { MessageBubble } from './MessageBubble';

interface Props {
  messages: ChatMessage[];
  loading: boolean;
  onRetry: (messageId: string) => void;
}

export function MessageList({ messages, loading, onRetry }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const shouldFollowRef = useRef(true);

  useEffect(() => {
    const list = listRef.current;
    if (list && shouldFollowRef.current) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const trackScroll = () => {
    const list = listRef.current;
    if (!list) return;
    shouldFollowRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < 96;
  };

  return (
    <div className="message-list" ref={listRef} onScroll={trackScroll} aria-live="polite" aria-busy={loading}>
      {loading ? <EmptyState message="正在读取历史消息…" /> : messages.length === 0 ? (
        <EmptyState message="这是一个新的会话。输入工作事项，开始梳理。" />
      ) : messages.map((message) => <MessageBubble key={message.id} message={message} onRetry={onRetry} />)}
    </div>
  );
}
