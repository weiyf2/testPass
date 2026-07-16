interface LogoMarkProps {
  className?: string;
  decorative?: boolean;
}

export function LogoMark({ className = '', decorative = true }: LogoMarkProps) {
  return (
    <img
      className={`logo-mark${className ? ` ${className}` : ''}`}
      src="/logo-crop.png"
      alt={decorative ? '' : '工作事项助手'}
      aria-hidden={decorative ? 'true' : undefined}
      draggable={false}
    />
  );
}
