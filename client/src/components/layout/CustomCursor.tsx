import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { cn } from '@/lib/utils';

type Mode = 'default' | 'link' | 'view' | 'drag' | 'rotate' | 'hidden';

/** Desktop-only cursor: a fine bronze dot with a trailing ring that morphs over interactive elements. */
export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<Mode>('default');
  const [label, setLabel] = useState('');
  const [pressed, setPressed] = useState(false);
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const rx = useSpring(x, { stiffness: 420, damping: 38, mass: 0.6 });
  const ry = useSpring(y, { stiffness: 420, damping: 38, mass: 0.6 });

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return;
    setEnabled(true);
    const onMove = (e: PointerEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
      const t = e.target as HTMLElement | null;
      const cursorEl = t?.closest<HTMLElement>('[data-cursor]');
      const interactive = t?.closest('a, button, [role="button"], input, select, textarea, label[for]');
      const next: Mode = cursorEl ? (cursorEl.dataset.cursor as Mode) : interactive ? 'link' : 'default';
      setMode(next);
      setLabel(cursorEl?.dataset.cursorLabel ?? '');
    };
    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => setMode('hidden');
    const onEnter = () => setMode('default');
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    document.documentElement.addEventListener('mouseleave', onLeave);
    document.documentElement.addEventListener('mouseenter', onEnter);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      document.documentElement.removeEventListener('mouseenter', onEnter);
    };
  }, [x, y]);

  if (!enabled) return null;
  const labels: Record<Mode, string> = { view: label || 'View', drag: label || 'Drag', rotate: label || '360°', default: '', link: '', hidden: '' };
  const hasLabel = Boolean(labels[mode]);
  const size = mode === 'link' ? 40 : hasLabel ? 72 : 34;

  return (
    <>
      <motion.div className="pointer-events-none fixed left-0 top-0 z-[200] h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent mix-blend-multiply dark:mix-blend-screen" style={{ x, y, opacity: mode === 'hidden' ? 0 : 1 }} />
      <motion.div
        className={cn('pointer-events-none fixed left-0 top-0 z-[199] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border transition-[width,height,background-color,border-color] duration-300 ease-out-expo', hasLabel ? 'border-accent bg-ink/85 backdrop-blur-sm' : mode === 'link' ? 'border-accent/80 bg-accent/10' : 'border-accent/60 bg-transparent')}
        style={{ x: rx, y: ry, width: pressed ? size * 0.85 : size, height: pressed ? size * 0.85 : size, opacity: mode === 'hidden' ? 0 : 1 }}
      >
        {labels[mode] && <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-ivory">{labels[mode]}</span>}
      </motion.div>
    </>
  );
}
