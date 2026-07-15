interface Props {
  message: string;
  onDismiss?: () => void;
}

export function ErrorBanner({ message, onDismiss }: Props) {
  return (
    <div className="error-banner" role="alert">
      <span aria-hidden="true">!</span>
      <p>{message}</p>
      {onDismiss ? <button type="button" onClick={onDismiss} aria-label="关闭错误提示">关闭</button> : null}
    </div>
  );
}
