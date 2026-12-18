import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

export function TextBlurReveal({
  text,
  as = 'h2',
  className,
}: {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const words = text.split(' ');
  const MotionTag = motion[as];

  if (shouldReduceMotion) {
    const StaticTag = as;
    return <StaticTag className={className}>{text}</StaticTag>;
  }

  return (
    <MotionTag
      aria-label={text}
      initial="hidden"
      animate="visible"
      className={cn('flex flex-wrap gap-x-[0.25em] gap-y-1', className)}
    >
      {words.map((word, idx) => (
        <motion.span
          key={`${idx}-${word}`}
          aria-hidden="true"
          variants={{
            hidden: { opacity: 0, y: 12, filter: 'blur(8px)' },
            visible: {
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
              transition: { duration: 0.45, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] },
            },
          }}
          className="inline-block"
        >
          {word}
        </motion.span>
      ))}
    </MotionTag>
  );
}

export default TextBlurReveal;
