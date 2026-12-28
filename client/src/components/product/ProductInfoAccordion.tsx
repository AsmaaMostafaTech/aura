import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, RotateCcw, Ruler, ShieldCheck, Truck } from 'lucide-react';
import { MATERIALS } from '@shared/constants';
import type { ProductDetail } from '@shared/types';
import { cn } from '@/lib/utils';

const ease = [0.16, 1, 0.3, 1] as const;

interface ProductInfoAccordionProps {
  product: Pick<ProductDetail, 'details' | 'dimensions' | 'materials'>;
  defaultOpen?: string | null;
  className?: string;
}

function SpecList({ items, empty }: { items: { label: string; value: string }[]; empty: string }) {
  if (items.length === 0) return <p className="text-[13px] leading-relaxed text-ink-muted">{empty}</p>;
  return (
    <dl className="grid gap-x-8 gap-y-3 text-[14px] sm:grid-cols-[9rem_1fr]">
      {items.map((row, i) => (
        <div key={`${row.label}-${i}`} className="contents">
          <dt className="eyebrow pt-0.5 text-ink-muted">{row.label}</dt>
          <dd className="text-ink-soft">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DeliveryItem({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-line text-accent">{icon}</span>
      <div>
        <div className="text-[14px] font-semibold text-ink">{title}</div>
        <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">{children}</p>
      </div>
    </li>
  );
}

/** Details, dimensions, materials and delivery — hairline rows with an animated open/close. */
export function ProductInfoAccordion({ product, defaultOpen = 'details', className }: ProductInfoAccordionProps) {
  const [open, setOpen] = useState<string | null>(defaultOpen);

  const materials = product.materials.map((key) => {
    const known = MATERIALS.find((m) => m.key === key);
    return { key, label: known?.label ?? key.charAt(0).toUpperCase() + key.slice(1), description: known?.description ?? null };
  });

  const items: { id: string; title: string; content: ReactNode }[] = [
    { id: 'details', title: 'Details', content: <SpecList items={product.details} empty="Full specifications for this piece are being prepared." /> },
    {
      id: 'dimensions',
      title: 'Dimensions',
      content: (
        <div>
          <SpecList items={product.dimensions} empty="Dimensions are being confirmed by the workshop." />
          <p className="mt-4 flex items-center gap-2 text-[12px] text-ink-muted">
            <Ruler className="h-3.5 w-3.5" strokeWidth={1.5} /> Dimensions in centimetres. Hand-finished pieces may vary by up to 1 cm.
          </p>
        </div>
      ),
    },
    {
      id: 'materials',
      title: 'Materials',
      content: (
        <ul className="space-y-4">
          {materials.map((m) => (
            <li key={m.key}>
              <div className="text-[14px] font-semibold text-ink">{m.label}</div>
              {m.description && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">{m.description}</p>}
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: 'delivery',
      title: 'Delivery & returns',
      content: (
        <ul className="space-y-4">
          <DeliveryItem icon={<Truck className="h-4 w-4" strokeWidth={1.5} />} title="Ships in 2–4 weeks">
            Made to order in small European workshops. White-glove delivery places and assembles the piece in your room, complimentary over $1,500.
          </DeliveryItem>
          <DeliveryItem icon={<ShieldCheck className="h-4 w-4" strokeWidth={1.5} />} title="15-year guarantee">
            Every frame and joint is guaranteed for fifteen years — repaired or replaced, no questions asked.
          </DeliveryItem>
          <DeliveryItem icon={<RotateCcw className="h-4 w-4" strokeWidth={1.5} />} title="Free returns within 100 days">
            Live with it for a season. If it is not right, we collect it and refund you in full.
          </DeliveryItem>
        </ul>
      ),
    },
  ];

  return (
    <div className={cn('border-t border-line', className)}>
      {items.map((item) => {
        const isOpen = open === item.id;
        return (
          <div key={item.id} className="border-b border-line">
            <button type="button" aria-expanded={isOpen} aria-controls={`product-info-${item.id}`} onClick={() => setOpen(isOpen ? null : item.id)} className="flex w-full items-center justify-between gap-4 py-5 text-left">
              <span className="text-[15px] font-semibold text-ink">{item.title}</span>
              <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink-muted transition-transform duration-500 ease-out-expo', isOpen && 'rotate-180')} strokeWidth={1.5} />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div id={`product-info-${item.id}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease }} className="overflow-hidden">
                  <div className="pb-6 pr-6">{item.content}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
