import { memo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import type { LayerKey } from '@/types';

const ERA_OPTIONS: { layer: LayerKey; label: string; compactLabel: string }[] = [
  { layer: 'today', label: 'Сегодня · 2027', compactLabel: 'Сегодня · 2027' },
  { layer: 'history', label: 'Что было раньше', compactLabel: 'Раньше' },
];

export const EraTimelineScrubber = memo(function EraTimelineScrubber({
  currentLayer,
  onSelectLayer,
  compact = false,
  className,
}: {
  currentLayer: LayerKey;
  onSelectLayer: (layer: LayerKey, origin?: { x: number; y: number }) => void;
  compact?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label="Переключение слоя времени на карте"
      className={cn(
        'pointer-events-auto inline-flex max-w-full items-center gap-1 rounded-full border border-border bg-card p-1.5 shadow-lg',
        compact && 'grid w-full grid-cols-2 p-1 shadow-none',
        className,
      )}
    >
      {ERA_OPTIONS.map((option) => {
        const isActive = option.layer === currentLayer;
        const isHistory = option.layer === 'history';

        return (
          <button
            key={option.layer}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              onSelectLayer(option.layer, {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              });
            }}
            className={cn(
              'relative flex cursor-pointer items-center justify-center rounded-full font-sans text-xs font-semibold whitespace-nowrap transition-colors',
              compact ? 'min-h-[40px] w-full px-3 py-2' : 'min-h-[40px] px-5 py-2',
              isActive
                ? isHistory
                  ? 'text-accent-foreground'
                  : 'text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {isActive && (
              <motion.span
                layoutId={compact ? 'era-toggle-pill-mobile' : 'era-toggle-pill'}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 360, damping: 30 }
                }
                className={cn(
                  'absolute inset-0 rounded-full shadow-xs',
                  isHistory ? 'bg-accent' : 'bg-primary',
                )}
              />
            )}
            <span className="relative z-10">
              {compact ? option.compactLabel : option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
});

export default EraTimelineScrubber;
