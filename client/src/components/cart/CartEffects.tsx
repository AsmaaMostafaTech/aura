import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUiStore } from '@/store/ui';

interface FlyItem { id: number; x: number; y: number; image: string }

/** Renders the "fly to bag" animation: the product thumbnail glides from the clicked button to the bag icon. */
export function CartEffects() {
  const [items, setItems] = useState<FlyItem[]>([]);
  const setCartEvent = useUiStore((s) => s.setCartEvent);
  useEffect(() => {
    setCartEvent(({ x, y, image }) => {
      const id = Date.now() + Math.random();
      setItems((list) => [...list, { id, x, y, image }]);
      window.setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 900);
    });
    return () => setCartEvent(null);
  }, [setCartEvent]);
  return (
    <div className="pointer-events-none fixed inset-0 z-[140]" aria-hidden>
      <AnimatePresence>
        {items.map((i) => (
          <motion.img
            key={i.id}
            src={i.image}
            alt=""
            initial={{ x: i.x - 24, y: i.y - 24, opacity: 1, scale: 1 }}
            animate={{ x: window.innerWidth - 40, y: 60, opacity: 0.2, scale: 0.1 }}
            transition={{ duration: 0.75, ease: [0.65, 0, 0.35, 1] }}
            className="absolute left-0 top-0 h-12 w-12 rounded-sm object-cover shadow-paper"
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
