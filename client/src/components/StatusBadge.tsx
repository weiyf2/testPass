import type { ChatStatus } from '../types';

const labels: Record<ChatStatus, string> = {
  sending: '发送中',
  pending: '等待中',
  streaming: '生成中',
  completed: '已完成',
  cancelled: '已取消',
  failed: '生成失败',
  retryable: '重试中'
};

interface Props {
  status: ChatStatus;
  onRetry?: () => void;
}

export function StatusBadge({ status, onRetry }: Props) {
  const canRetry = status === 'failed' || status === 'cancelled';
  return (
    <span className={`status-badge status-${status}`}>
      <span className="status-indicator" aria-hidden="true" />
      <span>{labels[status]}</span>
      {canRetry && onRetry ? <button type="button" onClick={onRetry}>重试</button> : null}
    </span>
  );
}
