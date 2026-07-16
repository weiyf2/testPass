import { ArrowRight, ClipboardList, ShieldCheck, Target } from 'lucide-react';
import { motion } from 'motion/react';
import { LogoMark } from './LogoMark';

interface Props {
  message?: string;
  title?: string;
  suggestions?: string[];
  onSuggest?: (text: string) => void;
}

export function EmptyState({ message = '暂无会话，先创建一个新的工作事项对话吧。', title, suggestions, onSuggest }: Props) {
  if (!title && (!suggestions || suggestions.length === 0)) {
    return <div className="empty-state" role="status">{message}</div>;
  }
  return (
    <div className="empty-state" role="status">
      <div className="empty-hero">
        <div className="empty-logo-wrap" aria-hidden="true"><LogoMark className="empty-logo" /><i /><i /></div>
        {title ? <h2>{title === '今天想梳理什么工作事项？' ? <>您好，我是您的<span>工作事项助手</span> <span aria-label="挥手">👋</span></> : title}</h2> : null}
        <p>{message}</p>
        {suggestions && suggestions.length > 0 && onSuggest ? (
          <div className="suggestion-list">
            {suggestions.map((suggestion, index) => (
              <motion.button
                className={`suggestion-chip suggestion-${index + 1}`}
                type="button"
                key={suggestion}
                onClick={() => onSuggest(suggestion)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className="suggestion-icon" aria-hidden="true">
                  {index === 0 ? <ShieldCheck size={21} /> : index === 1 ? <ClipboardList size={21} /> : <Target size={21} />}
                </span>
                <span>{suggestion}</span>
                <ArrowRight size={20} strokeWidth={1.8} aria-hidden="true" />
              </motion.button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
