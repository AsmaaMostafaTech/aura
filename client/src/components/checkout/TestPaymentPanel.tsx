import { CreditCard, Lock, ShieldCheck } from 'lucide-react';
import type { PaymentMethod } from '@shared/types';
import { formatPrice, cn } from '@/lib/utils';
import { Button } from '@/components/ui';

interface TestPaymentPanelProps {
  amount: number;
  paymentMethod: PaymentMethod;
  loading?: boolean;
  disabled?: boolean;
  onPay: () => void;
  error?: string | null;
}

/** Sandbox notice + a real-looking but inert card field. Nothing here ever reaches a card network. */
export function TestPaymentPanel({ amount, paymentMethod, loading, disabled, onPay, error }: TestPaymentPanelProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4 border border-line bg-surface-2/60 p-4" role="note">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.5} />
        <div>
          <p className="text-[14px] font-semibold text-ink">Test payment environment</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">Sandbox — no card is charged. Your order will be marked as paid immediately so you can follow it end to end.</p>
        </div>
      </div>

      <div className={cn('border border-line bg-surface-2/50 p-5', disabled && 'opacity-60')} aria-disabled="true">
        <div className="flex items-center justify-between">
          <span className="eyebrow text-ink-muted">Card</span>
          <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-ink-muted">
            <Lock className="h-3 w-3" strokeWidth={1.5} /> Sandbox
          </span>
        </div>
        <div className="mt-5 flex items-center gap-4">
          <CreditCard className="h-6 w-6 text-ink-muted" strokeWidth={1.25} />
          <span className="font-display text-[24px] tracking-[0.08em] text-ink-soft tabular">4242 4242 4242 4242</span>
        </div>
        <div className="mt-5 flex items-center justify-between text-[12px] uppercase tracking-[0.16em] text-ink-muted">
          <span className="tabular">12 / 29</span>
          <span className="tabular">AURA Client</span>
          <span className="tabular">•••</span>
        </div>
      </div>
      <p className="text-[12px] leading-relaxed text-ink-muted">
        Charged with the built-in <span className="text-ink-soft">{paymentMethod === 'test' ? 'test' : paymentMethod}</span> gateway. Switch to a live provider by configuring <span className="text-ink-soft">STRIPE_SECRET_KEY</span> on the API.
      </p>

      {error && (
        <p className="text-[13px] leading-relaxed text-danger" role="alert">
          {error}
        </p>
      )}

      <Button type="button" size="lg" full loading={loading} disabled={disabled} icon={<Lock className="h-4 w-4" />} onClick={onPay}>
        Pay {formatPrice(amount)}
      </Button>
    </div>
  );
}
