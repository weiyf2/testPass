import { useRef, useState, type KeyboardEvent } from 'react';

interface Props {
  busy: boolean;
  disabled?: boolean;
  onSend: (content: string) => Promise<void>;
  onCancel: () => Promise<void>;
  onValidationError: (message: string) => void;
}

export function Composer({ busy, disabled = false, onSend, onCancel, onValidationError }: Props) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const empty = value.trim().length === 0;

  const submit = async () => {
    if (empty) {
      onValidationError('请输入要梳理的工作事项');
      textareaRef.current?.focus();
      return;
    }
    const content = value.trim();
    setValue('');
    await onSend(content);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!busy && !disabled) void submit();
  };

  return (
    <div className="composer-wrap">
      <div className={`composer${busy ? ' is-busy' : ''}`}>
        <label className="sr-only" htmlFor="message-input">输入工作事项</label>
        <textarea
          id="message-input"
          ref={textareaRef}
          rows={3}
          value={value}
          disabled={disabled || busy}
          maxLength={2000}
          placeholder={disabled ? '请先新建或选择会话' : '请输入你的问题'}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <div className="composer-actions">
          <span>{value.length}/2000</span>
          {busy ? (
            <button className="cancel-button" type="button" onClick={() => void onCancel()}><span aria-hidden="true">■</span>取消</button>
          ) : (
            <button className="send-button" type="button" disabled={empty || disabled} onClick={() => void submit()} aria-label="发送消息">发送</button>
          )}
        </div>
      </div>
      <p className="composer-hint">{empty ? '请输入内容后发送 · ' : ''}Enter 发送，Shift+Enter 换行</p>
    </div>
  );
}
