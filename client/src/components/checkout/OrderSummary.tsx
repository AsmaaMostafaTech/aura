import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Tag, X } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, TAX_RATE } from '@shared/constants';
import type { CouponValidation } from '@shared/types';
import { useCartStore, type CartLine } from '@/store/cart';
import { checkoutApi } from '@/services';
import { formatPrice, mediaUrl } from '@/lib/utils';
import { ImageSmart, Spinner } from '@/components/ui';

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

export interface Totals {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  couponCode: string | null;
  couponLabel: string | null;
}

/** Mirrors the server rules (free shipping over the threshold, tax on the discounted subtotal). */
export function computeTotals(subtotal: number, validation: CouponValidation | null | undefined): Totals {
  const valid = Boolean(validation?.valid);
  const discount = valid ? (validation?.discount ?? 0) : 0;
  const shipping = valid ? validation!.shipping : subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const tax = valid ? validation!.total - (subtotal - discount + shipping) : Math.round(subtotal * TAX_RATE);
  const total = valid ? validation!.total : subtotal - discount + shipping + tax;
  const coupon = valid ? validation!.coupon : null;
  const couponLabel = coupon
    ? coupon.type === 'percent'
      ? `${coupon.value}% off`
      : coupon.type === 'fixed'
        ? `${formatPrice(coupon.value)} off`
        : 'Free delivery'
    : null;
  return { subtotal, discount, shipping, tax, total, couponCode: coupon?.code ?? null, couponLabel };
}

/** Bag coupon state + server validation. The cart store owns the code so it survives the trip from bag → checkout. */
export function useCoupon(subtotal: number) {
  const coupon = useCartStore((s) => s.coupon);
  const setCoupon = useCartStore((s) => s.setCoupon);
  const code = coupon?.code ?? null;
  const query = useQuery({
    queryKey: ['coupon', code, subtotal],
    queryFn: () => checkoutApi.validateCoupon(code ?? '', subtotal),
    enabled: Boolean(code) && subtotal > 0,
    staleTime: 0,
  });
  const validation = code && subtotal > 0 ? query.data : undefined;
  return {
    code,
    validation,
    isValidating: Boolean(code) && query.isFetching,
    totals: computeTotals(subtotal, validation),
    apply: (next: string) => setCoupon(next.trim().toUpperCase() || null),
    remove: () => setCoupon(null),
  };
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function Row({ label, value, muted, strong }: { label: React.ReactNode; value: React.ReactNode; muted?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-[14px]">
      <span className={muted ? 'text-ink-muted' : 'text-ink-soft'}>{label}</span>
      <span className={`tabular ${strong ? 'font-display text-[26px] text-ink' : 'text-ink'}`}>{value}</span>
    </div>
  );
}

/** "Have a code?" disclosure, applied-code row and the server's rejection reason. */
export function CouponBox({ subtotal, serverError, className }: { subtotal: number; serverError?: string | null; className?: string }) {
  const { code, validation, isValidating, apply, remove } = useCoupon(subtotal);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const valid = Boolean(validation?.valid);
  const reason = validation && !valid ? validation.reason ?? 'This code could not be applied' : null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    apply(draft);
    setDraft('');
  };

  if (!code) {
    return (
      <div className={className}>
        {open ? (
          <form onSubmit={submit} className="flex items-end gap-3">
            <label className="flex-1">
              <span className="eyebrow text-ink-muted">Promotion code</span>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="e.g. WELCOME10"
                autoComplete="off"
                aria-label="Promotion code"
                className="mt-2 h-11 w-full border-b border-line-strong bg-transparent text-[15px] uppercase tracking-[0.12em] text-ink outline-none transition-colors placeholder:text-ink-faint placeholder:normal-case placeholder:tracking-normal focus:border-ink"
              />
            </label>
            <button type="submit" className="h-11 px-4 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink transition-colors hover:text-accent">
              Apply
            </button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Hide promotion code" className="flex h-11 w-11 items-center justify-center text-ink-muted transition-colors hover:text-ink">
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="link-underline flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink">
            <Tag className="h-4 w-4" strokeWidth={1.5} /> Have a code?
          </button>
        )}
        {serverError && (
          <p className="mt-2 text-[12px] text-danger" role="alert">
            {serverError}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className={valid ? 'flex h-7 w-7 items-center justify-center bg-success/10 text-success' : 'flex h-7 w-7 items-center justify-center bg-danger/10 text-danger'}>
            {isValidating ? <Spinner className="h-3.5 w-3.5" /> : valid ? <Check className="h-3.5 w-3.5" strokeWidth={2} /> : <X className="h-3.5 w-3.5" strokeWidth={2} />}
          </span>
          <span>
            <span className="block text-[13px] font-semibold uppercase tracking-[0.14em] text-ink">{code}</span>
            <span className="block text-[12px] text-ink-muted">{isValidating ? 'Checking…' : valid ? 'Applied' : 'Not applied'}</span>
          </span>
        </div>
        <div className="flex items-center gap-4">
          {valid && validation && <span className="text-[13px] text-success tabular">−{formatPrice(validation.discount)}</span>}
          <button onClick={remove} className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted transition-colors hover:text-danger">
            Remove
          </button>
        </div>
      </div>
      {reason && (
        <p className="mt-3 text-[12px] leading-relaxed text-danger" role="alert">
          {reason}
        </p>
      )}
      {serverError && (
        <p className="mt-2 text-[12px] text-danger" role="alert">
          {serverError}
        </p>
      )}
    </div>
  );
}

export function TotalsRows({ totals, className }: { totals: Totals; className?: string }) {
  return (
    <div className={className}>
      <Row label="Subtotal" value={formatPrice(totals.subtotal)} />
      {totals.discount > 0 && (
        <Row
          label={
            <>
              Discount <span className="text-ink-faint">({totals.couponCode})</span>
            </>
          }
          value={<span className="text-success">−{formatPrice(totals.discount)}</span>}
        />
      )}
      <Row label="Delivery" value={totals.shipping === 0 ? <span className="text-success">Complimentary</span> : formatPrice(totals.shipping)} />
      <Row label="Estimated tax" value={formatPrice(totals.tax)} />
    </div>
  );
}

/** Sticky checkout summary: lines, coupon, totals (always from the server validation when a code is applied). */
export function OrderSummary({ lines, subtotal, couponError, className }: { lines: CartLine[]; subtotal: number; couponError?: string | null; className?: string }) {
  const { totals } = useCoupon(subtotal);
  const freeShipping = totals.shipping === 0;
  return (
    <aside className={className}>
      <div className="border-t border-line pt-6">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow text-ink-muted">Order summary</span>
          <Link to="/bag" className="link-underline text-[12px] font-semibold uppercase tracking-[0.16em] text-ink">
            Edit bag
          </Link>
        </div>
        <ul className="mt-6 divide-y divide-line">
          {lines.map((l) => (
            <li key={l.key} className="flex gap-4 py-4">
              <Link to={`/product/${l.slug}`} className="block h-20 w-16 shrink-0 overflow-hidden bg-surface-2" aria-label={`View ${l.name}`}>
                <ImageSmart src={mediaUrl(l.image)} alt={l.name} className="h-full w-full" sizes="64px" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <Link to={`/product/${l.slug}`} className="font-display text-[18px] leading-tight text-ink transition-colors hover:text-accent">
                    {l.name}
                  </Link>
                  <span className="shrink-0 text-[14px] font-semibold tabular">{formatPrice(l.price * l.quantity)}</span>
                </div>
                {l.options.length > 0 && <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-ink-muted">{l.options.map((o) => o.value).join(' · ')}</p>}
                <p className="mt-auto text-[12px] text-ink-muted tabular">
                  Qty {l.quantity} · {formatPrice(l.price)}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <CouponBox subtotal={subtotal} serverError={couponError} className="mt-2 border-t border-line py-4" />
        <TotalsRows totals={totals} className="space-y-2.5 border-t border-line pt-4" />
        <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-[13px] font-semibold uppercase tracking-[0.16em] text-ink">Total</span>
          <span className="font-display text-[32px] leading-none text-ink tabular">{formatPrice(totals.total)}</span>
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-ink-muted">
          {freeShipping ? 'White-glove delivery is included with this order.' : `Add ${formatPrice(FREE_SHIPPING_THRESHOLD - totals.subtotal)} more to receive complimentary white-glove delivery.`}
          {' '}Taxes are estimated and confirmed at payment.
        </p>
      </div>
    </aside>
  );
}
