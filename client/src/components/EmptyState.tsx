export function EmptyState({ message = '暂无会话，先创建一个新的工作事项对话吧。' }: { message?: string }) {
  return <div className="empty-state" role="status">{message}</div>;
}
