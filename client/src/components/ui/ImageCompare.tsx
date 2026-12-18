import * as React from 'react';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ImageCompareProps {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt: string;
  afterAlt: string;
  beforeLabel?: string;
  afterLabel?: string;
  beforeFilter?: string;
  position?: number;
  defaultPosition?: number;
  onPositionChange?: (pos: number) => void;
  aspectClassName?: string;
  className?: string;
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));
const TOUCH_SLOP = 6;

export function ImageCompare({
  beforeSrc,
  afterSrc,
  beforeAlt,
  afterAlt,
  beforeLabel = '1903 · Архив',
  afterLabel = '2027 · Сейчас',
  beforeFilter,
  position: controlledPos,
  defaultPosition = 50,
  onPositionChange,
  aspectClassName = 'aspect-16/10',
  className,
}: ImageCompareProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const gripRef = React.useRef<HTMLDivElement>(null);
  const beforeLabelRef = React.useRef<HTMLSpanElement>(null);
  const afterLabelRef = React.useRef<HTMLSpanElement>(null);

  const [internalPos, setInternalPos] = React.useState(clamp(defaultPosition));
  const position = clamp(controlledPos ?? internalPos);
  const latest = React.useRef(position);
  latest.current = position;

  const [gliding, setGliding] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const [keyed, setKeyed] = React.useState(false);
  const [size, setSize] = React.useState({ w: 0, before: 0, after: 0 });

  const setPosition = (next: number) => {
    const val = Math.round(clamp(next) * 10) / 10;
    if (val === latest.current) return;
    latest.current = val;
    if (controlledPos === undefined) setInternalPos(val);
    onPositionChange?.(val);
  };

  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const rect = root.getBoundingClientRect();
      setSize({
        w: rect.width,
        before: beforeLabelRef.current?.offsetWidth ?? 0,
        after: afterLabelRef.current?.offsetWidth ?? 0,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!gliding) return;
    const id = window.setTimeout(() => setGliding(false), 210);
    return () => window.clearTimeout(id);
  }, [gliding]);

  const fromPointer = (e: { clientX: number }) => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return latest.current;
    return clamp(((e.clientX - rect.left) / rect.width) * 100);
  };

  const gesture = React.useRef<{ id: number; x: number; dragging: boolean; touch: boolean } | null>(
    null,
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const onGrip = gripRef.current?.contains(e.target as Node) ?? false;
    const touch = e.pointerType !== 'mouse';
    gesture.current = { id: e.pointerId, x: e.clientX, dragging: !touch, touch };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.preventDefault();
    gripRef.current?.focus({ preventScroll: true });
    setKeyed(false);
    if (!touch) setDragging(true);
    if (!touch && !onGrip) {
      setGliding(true);
      setPosition(fromPointer(e));
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    if (!g.dragging) {
      if (Math.abs(e.clientX - g.x) < TOUCH_SLOP) return;
      g.dragging = true;
      setDragging(true);
    }
    setGliding(false);
    setPosition(fromPointer(e));
  };

  const endGesture = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    setDragging(false);
    if (!cancelled && g.touch && !g.dragging) {
      setGliding(true);
      setPosition(fromPointer(e));
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 3;
    let next: number | undefined;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = latest.current + step;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = latest.current - step;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = 100;
    if (next === undefined) return;
    e.preventDefault();
    setKeyed(true);
    setGliding(false);
    setPosition(next);
  };

  const at = (position / 100) * size.w;
  const hideBefore = size.w > 0 && at < size.before + 22;
  const hideAfter = size.w > 0 && size.w - at < size.after + 22;
  const rest = 100 - position;
  const rounded = Math.round(position);
  const showReadout = dragging || keyed;

  return (
    <div
      ref={rootRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => endGesture(e, false)}
      onPointerCancel={(e) => endGesture(e, true)}
      className={cn(
        'relative isolate w-full cursor-ew-resize overflow-hidden rounded-xl border border-border bg-muted select-none touch-pan-y',
        aspectClassName,
        className,
      )}
    >
      <img
        src={afterSrc}
        alt={afterAlt}
        draggable={false}
        decoding="async"
        className="absolute inset-0 size-full object-cover select-none"
      />

      <div
        className={cn(
          'absolute inset-0',
          gliding ? 'transition-[clip-path] duration-180 ease-out' : '',
        )}
        style={{ clipPath: `inset(0 ${rest}% 0 0)` }}
      >
        <img
          src={beforeSrc}
          alt={beforeAlt}
          draggable={false}
          decoding="async"
          style={beforeFilter ? { filter: beforeFilter } : undefined}
          className="absolute inset-0 size-full object-cover select-none"
        />
      </div>

      <span
        ref={beforeLabelRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-2.5 left-2.5 inline-flex h-6 items-center rounded-full bg-accent/90 px-2.5 font-mono text-[11px] font-medium text-accent-foreground backdrop-blur-sm transition-opacity duration-150',
          hideBefore && 'opacity-0',
        )}
      >
        {beforeLabel}
      </span>
      <span
        ref={afterLabelRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-2.5 right-2.5 inline-flex h-6 items-center rounded-full bg-primary/88 px-2.5 font-mono text-[11px] font-medium text-primary-foreground backdrop-blur-sm transition-opacity duration-150',
          hideAfter && 'opacity-0',
        )}
      >
        {afterLabel}
      </span>

      <div
        className={cn(
          'pointer-events-none absolute inset-0',
          gliding ? 'transition-transform duration-180 ease-out' : '',
        )}
        style={{ transform: `translateX(${position}%)` }}
      >
        <span className="absolute inset-y-0 left-0 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_10px_rgba(28,26,23,0.65)]" />

        <div
          ref={gripRef}
          role="slider"
          tabIndex={0}
          aria-label={`Сравнить ${beforeLabel} и ${afterLabel}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={rounded}
          onKeyDown={onKeyDown}
          onFocus={(e) => setKeyed(e.currentTarget.matches(':focus-visible'))}
          onBlur={() => setKeyed(false)}
          className="pointer-events-auto absolute top-1/2 left-0 grid h-8 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-black/15 bg-white text-foreground shadow-[0_4px_14px_rgba(28,26,23,0.35)] transition-transform duration-150 active:scale-95"
        >
          <GripVertical className="size-3.5" aria-hidden="true" />
          <span
            aria-hidden="true"
            className={cn(
              'tabular-nums pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-full bg-primary/92 px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap text-primary-foreground transition-opacity duration-150',
              showReadout ? 'opacity-100' : 'opacity-0',
            )}
          >
            {rounded}% / {100 - rounded}%
          </span>
        </div>
      </div>
    </div>
  );
}

export default ImageCompare;
