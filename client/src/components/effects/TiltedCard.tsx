import * as React from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { cn } from '@/lib/utils';

const SPRING = { damping: 26, stiffness: 180, mass: 1 };

export function TiltedCard({
  children,
  rotateAmplitude = 7,
  className,
}: {
  children: React.ReactNode;
  rotateAmplitude?: number;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const gx = useMotionValue(50);
  const gy = useMotionValue(50);
  const go = useMotionValue(0);

  const rotateX = useSpring(rx, SPRING);
  const rotateY = useSpring(ry, SPRING);
  const glareOpacity = useSpring(go, { damping: 30, stiffness: 200 });
  const sheen = useMotionTemplate`radial-gradient(240px circle at ${gx}% ${gy}%, rgba(255,255,255,0.28), transparent 70%)`;

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduced || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (!r.width || !r.height) return;
    rx.set(((e.clientY - r.top - r.height / 2) / (r.height / 2)) * -rotateAmplitude);
    ry.set(((e.clientX - r.left - r.width / 2) / (r.width / 2)) * rotateAmplitude);
    gx.set(((e.clientX - r.left) / r.width) * 100);
    gy.set(((e.clientY - r.top) / r.height) * 100);
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseEnter={() => !reduced && go.set(1)}
      onMouseLeave={() => {
        rx.set(0);
        ry.set(0);
        go.set(0);
      }}
      className={cn('relative [perspective:950px]', className)}
    >
      <motion.div
        style={reduced ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm will-change-transform"
      >
        {children}
        <motion.div
          aria-hidden="true"
          style={{ background: sheen, opacity: glareOpacity }}
          className="pointer-events-none absolute inset-0 mix-blend-overlay"
        />
      </motion.div>
    </div>
  );
}

export default TiltedCard;
