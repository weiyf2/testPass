import type { ChatMessage } from '../types';
import { StatusBadge } from './StatusBadge';
import { isAssistantPayload, StructuredAnswer } from './StructuredAnswer';
import { LogoMark } from './LogoMark';

interface Props {
  message: ChatMessage;
  onRetry: (messageId: string) => void;
}

function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(timestamp);
}

export function MessageBubble({ message, onRetry }: Props) {
  const assistantPayload = isAssistantPayload(message.payload) ? message.payload : null;
  const isAssistant = message.role === 'assistant';
  const streamingWithText = isAssistant && message.status === 'streaming' && message.content.length > 0;
  // 完成态徽标不常驻:仅进行中/异常状态保留,减少视觉噪音
  const showBadge = message.status !== 'completed';

  return (
    <article className={`message-row message-${message.role}`} aria-label={isAssistant ? '智能体回复' : '你的消息'}>
      {isAssistant ? <LogoMark className="assistant-avatar" /> : null}
      <div className="message-column">
        <div className="message-meta">
          <strong>{isAssistant ? '工作事项助手' : '你'}</strong>
          <time dateTime={new Date(message.createdAt).toISOString()}>{formatTime(message.createdAt)}</time>
        </div>
        <div className="message-bubble">
          {assistantPayload ? <StructuredAnswer payload={assistantPayload} /> : message.content ? (
            <p className="plain-message">
              {message.content}
              {streamingWithText ? <span className="stream-caret" aria-hidden="true" /> : null}
            </p>
          ) : message.status === 'completed' ? (
            <p className="plain-message">回复已完成，但内容暂不可展示。</p>
          ) : (
            <p className="stream-placeholder">
              <span className="dots" aria-hidden="true"><i /><i /><i /></span>
              正在分析你的工作事项…
            </p>
          )}
        </div>
        {showBadge ? <StatusBadge status={message.status} onRetry={isAssistant ? () => onRetry(message.id) : undefined} /> : null}
      </div>
    </article>
  );
}
