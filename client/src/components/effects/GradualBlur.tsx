export function GradualBlur({
  position = 'bottom',
  height = '3rem',
  colorVar = 'var(--card)',
  className = '',
}: {
  position?: 'top' | 'bottom';
  height?: string;
  strength?: number;
  divCount?: number;
  colorVar?: string;
  className?: string;
}) {
  const dir = position === 'top' ? 'to bottom' : 'to top';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 z-20 ${
        position === 'top' ? 'top-0' : 'bottom-0'
      } ${className}`}
      style={{
        height,
        background: `linear-gradient(${dir}, ${colorVar} 0%, color-mix(in srgb, ${colorVar} 76%, transparent) 38%, color-mix(in srgb, ${colorVar} 28%, transparent) 72%, transparent 100%)`,
      }}
    />
  );
}

export default GradualBlur;
