import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, RotateCw } from 'lucide-react';

export interface ArchivePostcard {
  id: string;
  year: string;
  era: 'history' | 'today';
  title: string;
  caption: string;
  image?: string | null;
}

export function InteractiveCardStack({ cards }: { cards: ArchivePostcard[] }) {
  const [order, setOrder] = useState<number[]>(() => cards.map((_, i) => i));
  const reduced = useReducedMotion();

  if (cards.length === 0) return null;

  const cycleNext = () => {
    setOrder((prev) => {
      if (prev.length <= 1) return prev;
      const [first, ...rest] = prev;
      return [...rest, first];
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase tabular-nums">
          Стопка открыток · {order[0] + 1} / {cards.length}
        </span>
        {cards.length > 1 && (
          <button
            type="button"
            onClick={cycleNext}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-foreground"
          >
            <span>Следующая</span>
            <RotateCw className="size-3" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="relative h-64 w-full select-none">
        <AnimatePresence initial={false}>
          {order.slice(0, 3).map((cardIdx, stackPos) => {
            const card = cards[cardIdx];
            if (!card) return null;
            const isTop = stackPos === 0;
            const offset = stackPos * 10;
            const scale = 1 - stackPos * 0.045;
            const rotate = stackPos === 0 ? 0 : stackPos === 1 ? 2.4 : -2.2;

            return (
              <motion.div
                key={card.id}
                drag={isTop && !reduced && cards.length > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.6}
                onDragEnd={(_, info) => {
                  if (Math.abs(info.offset.x) > 70) cycleNext();
                }}
                onClick={isTop && cards.length > 1 ? cycleNext : undefined}
                initial={{ opacity: 0, scale: 0.92, y: 18 }}
                animate={{
                  opacity: 1 - stackPos * 0.16,
                  scale,
                  y: offset,
                  rotate,
                  zIndex: 10 - stackPos,
                }}
                exit={{ opacity: 0, x: 140, rotate: 10, transition: { duration: 0.25 } }}
                transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                className={`absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-md ${
                  isTop && cards.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                {card.image ? (
                  <div className="relative h-36 w-full overflow-hidden rounded-xl bg-muted">
                    <img
                      src={card.image}
                      alt={card.title}
                      className={`size-full object-cover ${
                        card.era === 'history' ? 'sepia-[0.28] contrast-[0.98]' : ''
                      }`}
                    />
                    <span
                      className={`absolute top-2 left-2 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold text-accent-foreground ${
                        card.era === 'history' ? 'bg-accent/92' : 'bg-primary/90'
                      }`}
                    >
                      {card.year}
                    </span>
                  </div>
                ) : (
                  <div className="flex h-28 flex-col justify-between rounded-xl border border-border/80 bg-background p-3.5">
                    <span
                      className={`w-fit rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold text-accent-foreground ${
                        card.era === 'history' ? 'bg-accent' : 'bg-primary'
                      }`}
                    >
                      {card.year}
                    </span>
                    <div className="font-display text-xl font-semibold text-foreground">
                      {card.title}
                    </div>
                  </div>
                )}

                <div className="mt-2.5 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    {card.image && (
                      <div className="truncate font-display text-lg font-semibold text-foreground">
                        {card.title}
                      </div>
                    )}
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {card.caption}
                    </p>
                  </div>
                  {isTop && cards.length > 1 && (
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground">
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default InteractiveCardStack;
