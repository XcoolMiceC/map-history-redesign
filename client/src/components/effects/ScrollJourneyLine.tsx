import type { RefObject } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

export function ScrollJourneyLine({
  containerRef,
  accentColor = '#1c1a17',
  className = '',
}: {
  containerRef?: RefObject<HTMLElement | null>;
  accentColor?: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll(containerRef ? { container: containerRef } : undefined);
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-3 bottom-3 left-[15px] w-4 ${className}`}
    >
      <svg
        className="h-full w-full overflow-visible"
        viewBox="0 0 16 200"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M 8 0 L 8 200"
          stroke="currentColor"
          strokeOpacity="0.18"
          strokeWidth="2"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <motion.path
          d="M 8 0 L 8 200"
          stroke={accentColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: reduced ? 1 : 0.25 }}
          animate={{ pathLength: 1 }}
          transition={
            reduced ? { duration: 0 } : { duration: 0.9, ease: [0.16, 1, 0.3, 1] }
          }
          style={containerRef && !reduced ? { pathLength: smoothProgress } : undefined}
        />
      </svg>
    </div>
  );
}

export default ScrollJourneyLine;
