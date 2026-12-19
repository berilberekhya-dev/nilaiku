import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { pickEncouragement } from '@/lib/encouragements';
import { Selly } from './Selly';
import { SpeechBubble } from './SpeechBubble';
import { useSellyMood } from './sellyStore';

/**
 * The Selly that is always around: her eyes follow the cursor, she squishes when tapped and says
 * something nice, and she can be dragged and flung, then springs back.
 */
export function SquishySelly({ size = 64 }: { size?: number }) {
  const reduce = useReducedMotion();
  const mood = useSellyMood();
  const box = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [line, setLine] = useState<string | null>(null);

  useEffect(() => {
    if (reduce) return;
    const move = (e: PointerEvent) => {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      setLook({ x: (dx / d) * 3, y: (dy / d) * 3 });
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [reduce]);

  useEffect(() => {
    if (!line) return;
    const timer = setTimeout(() => setLine(null), 3500);
    return () => clearTimeout(timer);
  }, [line]);

  return (
    <div ref={box} className="relative">
      {line && (
        <div className="absolute bottom-full left-0 z-30 mb-3">
          <SpeechBubble>{line}</SpeechBubble>
        </div>
      )}
      <motion.button
        type="button"
        aria-label="Selly"
        onClick={() => setLine(pickEncouragement())}
        drag={!reduce}
        dragSnapToOrigin
        dragElastic={0.6}
        dragTransition={{ bounceStiffness: 400, bounceDamping: 14 }}
        whileTap={reduce ? undefined : { scale: 1.15, scaleY: 0.85 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        className="block cursor-grab touch-none rounded-full active:cursor-grabbing"
      >
        <Selly size={size} mood={mood} look={look} />
      </motion.button>
    </div>
  );
}
