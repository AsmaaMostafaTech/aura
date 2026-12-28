import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { uid } from '@/lib/utils';

type ToastKind = 'default' | 'success' | 'error' | 'info';
interface ToastItem {
  id: string;
  title: string;
  description?: string;
  kind: ToastKind;
  action?: { label: string; onClick: () => void };
  duration: number;
}

interface ToastContextValue {
  toast: (t: Omit<ToastItem, 'id' | 'kind' | 'duration'> & { kind?: ToastKind; duration?: number }) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    setItems((list) => list.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const toast = useCallback(
    (t: Omit<ToastItem, 'id' | 'kind' | 'duration'> & { kind?: ToastKind; duration?: number }) => {
      const id = uid('toast');
      const item: ToastItem = { ...t, id, kind: t.kind ?? 'default', duration: t.duration ?? 3800 };
      setItems((list) => [...list.slice(-3), item]);
      if (item.duration > 0) {
        const handle = window.setTimeout(() => dismiss(id), item.duration);
        timers.current.set(id, handle);
      }
      return id;
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);
  const icons: Record<ToastKind, ReactNode> = {
    success: <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={1.5} />,
    error: <AlertCircle className="h-4 w-4 text-danger" strokeWidth={1.5} />,
    info: <Info className="h-4 w-4 text-accent" strokeWidth={1.5} />,
    default: <span className="h-1.5 w-1.5 rounded-full bg-accent" />,
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[120] flex flex-col items-center gap-2 px-4 sm:items-end sm:right-6 sm:left-auto">
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 border border-line bg-surface/95 px-4 py-3 shadow-paper backdrop-blur-md"
              role="status"
            >
              <span className="mt-0.5">{icons[t.kind]}</span>
              <div className="flex-1 text-[13px] leading-snug">
                <p className="font-semibold text-ink">{t.title}</p>
                {t.description && <p className="mt-0.5 text-ink-muted">{t.description}</p>}
                {t.action && (
                  <button
                    onClick={() => {
                      t.action?.onClick();
                      dismiss(t.id);
                    }}
                    className="link-underline mt-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-accent"
                  >
                    {t.action.label}
                  </button>
                )}
              </div>
              <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-ink-muted transition-colors hover:text-ink">
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
