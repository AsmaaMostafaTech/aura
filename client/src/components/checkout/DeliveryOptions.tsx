import { CalendarDays, Truck, Wrench } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from '@shared/constants';
import { formatPrice, cn } from '@/lib/utils';
import { Textarea } from '@/components/ui';

export type DeliveryChoice = 'whiteglove' | 'scheduled';

/** Flat fee for the scheduled service. Informational only: the API prices a single shipping fee, so the choice travels in `notes`. */
export const ASSEMBLY_FEE = 14900;

interface DeliveryOptionsProps {
  value: DeliveryChoice;
  onChange: (v: DeliveryChoice) => void;
  subtotal: number;
  notes: string;
  onNotesChange: (v: string) => void;
}

const OPTIONS: { key: DeliveryChoice; icon: typeof Truck; title: string; description: string; detail: string }[] = [
  {
    key: 'whiteglove',
    icon: Truck,
    title: 'White-glove delivery',
    description: 'Our team delivers to your room of choice, unpacks and removes all packaging. Assembly of legs and fittings is included.',
    detail: '2–4 weeks · Tracked from the workshop',
  },
  {
    key: 'scheduled',
    icon: Wrench,
    title: 'Scheduled delivery + assembly',
    description: 'Choose a two-hour window. Our fitters assemble every piece in place, level it on your floor and walk you through care.',
    detail: '2–4 weeks · You pick the window after purchase',
  },
];

export function DeliveryOptions({ value, onChange, subtotal, notes, onNotesChange }: DeliveryOptionsProps) {
  const whiteGlovePrice = subtotal >= FREE_SHIPPING_THRESHOLD ? 'Complimentary' : formatPrice(SHIPPING_FEE);

  return (
    <div>
      <div className="grid gap-4">
        {OPTIONS.map((o) => {
          const active = value === o.key;
          const Icon = o.icon;
          const price = o.key === 'whiteglove' ? whiteGlovePrice : `${formatPrice(ASSEMBLY_FEE)} · arranged after purchase`;
          return (
            <label
              key={o.key}
              className={cn('group flex cursor-pointer gap-5 border p-5 transition-colors duration-300 sm:p-6', active ? 'border-ink bg-surface' : 'border-line hover:border-line-strong')}
            >
              <input type="radio" name="delivery" value={o.key} checked={active} onChange={() => onChange(o.key)} className="sr-only" />
              <span className={cn('mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors', active ? 'border-ink' : 'border-line-strong group-hover:border-ink')} aria-hidden>
                {active && <span className="h-2 w-2 rounded-full bg-ink" />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-start justify-between gap-4">
                  <span className="flex items-center gap-3">
                    <Icon className={cn('h-5 w-5', active ? 'text-accent' : 'text-ink-muted')} strokeWidth={1.5} />
                    <span className="font-display text-[22px] leading-tight text-ink">{o.title}</span>
                  </span>
                  <span className={cn('eyebrow shrink-0 text-right tabular', active ? 'text-accent' : 'text-ink-muted')}>{price}</span>
                </span>
                <span className="mt-2 block text-[14px] leading-relaxed text-ink-muted">{o.description}</span>
                <span className="mt-3 flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-ink-muted">
                  <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.5} /> {o.detail}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {value === 'scheduled' && (
        <p className="mt-4 border-l-2 border-accent pl-4 text-[13px] leading-relaxed text-ink-muted">
          The {formatPrice(ASSEMBLY_FEE)} assembly fee is confirmed with our concierge once your window is booked. It is not added to today’s total.
        </p>
      )}

      <div className="mt-10">
        <Textarea
          label="Order notes"
          hint="Delivery access, preferred days, a gate code — anything our team should know. Optional."
          value={notes}
          maxLength={600}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="e.g. Please use the side entrance; the lift fits up to 200 × 100 cm."
        />
      </div>
    </div>
  );
}

/** Serialises the delivery preference and free-text notes into the single `notes` field the API accepts. */
export function composeNotes(delivery: DeliveryChoice, notes: string): string | undefined {
  const parts = [`Delivery preference: ${delivery === 'scheduled' ? 'Scheduled delivery + assembly' : 'White-glove delivery'}`];
  const text = notes.trim();
  if (text) parts.push(text);
  return parts.join('\n');
}
