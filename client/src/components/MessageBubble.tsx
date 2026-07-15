import type { ChatMessage } from '../types';
import { StatusBadge } from './StatusBadge';
import { isAssistantPayload, StructuredAnswer } from './StructuredAnswer';

interface Props {
  message: ChatMessage;
  onRetry: (messageId: string) => void;
}

function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(timestamp);
}

export function MessageBubble({ message, onRetry }: Props) {
  const assistantPayload = isAssistantPayload(message.payload) ? message.payload : null;
  return (
    <article className={`message-row message-${message.role}`} aria-label={message.role === 'user' ? '你的消息' : '智能体回复'}>
      {message.role === 'assistant' ? <div className="assistant-avatar" aria-hidden="true">助</div> : null}
      <div className="message-column">
        <div className="message-meta">
          <strong>{message.role === 'assistant' ? '工作事项助手' : '你'}</strong>
          <time dateTime={new Date(message.createdAt).toISOString()}>{formatTime(message.createdAt)}</time>
        </div>
        <div className="message-bubble">
          {assistantPayload ? <StructuredAnswer payload={assistantPayload} /> : message.content ? <p className="plain-message">{message.content}</p> : message.status === 'completed' ? (
            <p className="plain-message">回复已完成，但内容暂不可展示。</p>
          ) : (
            <p className="stream-placeholder"><span aria-hidden="true" />正在分析你的工作事项…</p>
          )}
        </div>
        <StatusBadge status={message.status} onRetry={message.role === 'assistant' ? () => onRetry(message.id) : undefined} />
      </div>
    </article>
  );
}
