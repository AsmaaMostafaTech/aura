import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLockBodyScroll } from '@/hooks';

type Size = 'sm' | 'md' | 'lg' | 'xl' | 'full';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: Size;
  className?: string;
  closeOnBackdrop?: boolean;
  hideClose?: boolean;
}

const sizes: Record<Size, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
  full: 'max-w-[min(1400px,95vw)] h-[92vh]',
};

/** Editorial modal: soft overlay, panel that lifts and settles. ESC / backdrop close, scroll locked. */
export function Modal({ open, onClose, title, description, children, footer, size = 'md', className, closeOnBackdrop = true, hideClose }: ModalProps) {
  useLockBodyScroll(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          role="dialog"
          aria-modal="true"
        >
          <div className="absolute inset-0 bg-overlay backdrop-blur-[6px]" onClick={closeOnBackdrop ? onClose : undefined} />
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.985 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className={cn('relative flex max-h-[92vh] w-full flex-col bg-surface shadow-float', sizes[size], className)}
          >
            {(title || !hideClose) && (
              <div className="flex items-start justify-between gap-6 border-b border-line px-6 py-5 sm:px-8">
                <div>
                  {title && <h3 className="text-display-sm">{title}</h3>}
                  {description && <p className="mt-1 text-[13px] text-ink-muted">{description}</p>}
                </div>
                {!hideClose && (
                  <button onClick={onClose} aria-label="Close" className="-mr-2 flex h-10 w-10 items-center justify-center text-ink-muted transition-colors hover:text-ink">
                    <X className="h-5 w-5" strokeWidth={1.5} />
                  </button>
                )}
              </div>
            )}
            <div className="overflow-y-auto overscroll-contain px-6 py-6 sm:px-8">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-6 py-4 sm:px-8">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
