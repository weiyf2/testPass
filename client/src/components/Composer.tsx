import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Paperclip, Send, Square } from 'lucide-react';

interface Props {
  busy: boolean;
  disabled?: boolean;
  onSend: (content: string) => Promise<void>;
  onCancel: () => Promise<void>;
  onValidationError: (message: string) => void;
}

const MAX_LENGTH = 2000;

export function Composer({ busy, disabled = false, onSend, onCancel, onValidationError }: Props) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const empty = value.trim().length === 0;
  const nearLimit = value.length > MAX_LENGTH * 0.9;

  // 输入内容变化时自动增高,回到单行时收缩
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
  }, [value]);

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
          rows={1}
          value={value}
          disabled={disabled || busy}
          maxLength={MAX_LENGTH}
          placeholder={disabled ? '请先新建或选择会话' : '描述你的工作事项，例如“帮我梳理本周发布风险”'}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <div className="composer-actions">
          <button className="attachment-button" type="button" disabled aria-label="添加附件（暂未开放）" title="附件功能暂未开放">
            <Paperclip size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
          {nearLimit ? <span>{value.length}/{MAX_LENGTH}</span> : null}
          {busy ? (
            <button className="cancel-button" type="button" onClick={() => void onCancel()}><Square size={13} fill="currentColor" aria-hidden="true" />停止生成</button>
          ) : (
            <button className="send-button" type="button" disabled={empty || disabled} onClick={() => void submit()} aria-label="发送消息">
              <Send size={17} strokeWidth={1.9} aria-hidden="true" />发送
            </button>
          )}
        </div>
      </div>
      <p className="composer-hint"><kbd>Enter</kbd> 发送 · <kbd>Shift</kbd> + <kbd>Enter</kbd> 换行</p>
    </div>
  );
}
