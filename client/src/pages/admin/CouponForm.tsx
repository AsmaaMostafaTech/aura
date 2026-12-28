import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import type { Coupon, CouponType } from '@shared/types';
import { cn, formatPrice } from '@/lib/utils';
import { Button, Checkbox, Input } from '@/components/ui';
import { dollarsInput, errorMessage, fromDateInput, toDateInput, toCents } from '@/components/admin/lib';

export interface CouponFormValues { code: string; type: CouponType; value: number; minSubtotal: number; maxDiscount: number | null; usageLimit: number | null; startsAt: string; endsAt: string; isActive: boolean }

interface CouponFormProps {
  coupon?: Coupon;
  existingCodes?: string[];
  saving: boolean;
  onSubmit: (v: CouponFormValues) => Promise<void> | void;
  onCancel: () => void;
}

const TYPES: { value: CouponType; label: string; hint: string }[] = [
  { value: 'percent', label: 'Percentage', hint: 'e.g. 10 for 10% off' },
  { value: 'fixed', label: 'Fixed amount', hint: 'Dollars off the subtotal' },
  { value: 'freeship', label: 'Free shipping', hint: 'Shipping fee waived' },
];

export function couponToBody(v: CouponFormValues): Partial<Coupon> {
  return {
    code: v.code.trim().toUpperCase(), type: v.type as CouponType,
    value: v.type === 'percent' ? Math.round(v.value) : v.type === 'fixed' ? toCents(v.value) : 0,
    minSubtotal: toCents(v.minSubtotal), maxDiscount: v.maxDiscount === null ? null : toCents(v.maxDiscount), usageLimit: v.usageLimit,
    startsAt: fromDateInput(v.startsAt), endsAt: fromDateInput(v.endsAt, true), isActive: v.isActive,
  };
}

export function couponToForm(c: Coupon): CouponFormValues {
  return { code: c.code, type: c.type, value: c.type === 'percent' ? c.value : Number(dollarsInput(c.value)), minSubtotal: Number(dollarsInput(c.minSubtotal)), maxDiscount: c.maxDiscount === null ? null : Number(dollarsInput(c.maxDiscount)), usageLimit: c.usageLimit, startsAt: toDateInput(c.startsAt), endsAt: toDateInput(c.endsAt), isActive: c.isActive };
}

const ERROR_TEXT = 'text-[12px] text-danger';
const field = 'h-9 border-b border-line-strong bg-transparent text-[13px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink';

/** Discount editor — dollars in the form, cents to the API. */
export function CouponForm({ coupon, existingCodes = [], saving, onSubmit, onCancel }: CouponFormProps) {
  const [v, setV] = useState<CouponFormValues>(coupon ? couponToForm(coupon) : { code: '', type: 'percent', value: 10, minSubtotal: 0, maxDiscount: null, usageLimit: null, startsAt: '', endsAt: '', isActive: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const set = <K extends keyof CouponFormValues>(k: K, val: CouponFormValues[K]) => { setV((s) => ({ ...s, [k]: val })); setErrors((e) => ({ ...e, [k]: '' })); };
  const num = (s: string) => (s.trim() === '' ? null : Number(s));

  const validate = () => {
    const e: Record<string, string> = {};
    if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/i.test(v.code.trim())) e.code = '3–32 characters: letters, numbers, hyphens';
    else if (v.code.trim().toUpperCase() !== coupon?.code && existingCodes.some((c) => c.toUpperCase() === v.code.trim().toUpperCase())) e.code = 'Another coupon uses this code';
    if (v.type === 'percent' && (!Number.isFinite(v.value) || v.value <= 0 || v.value > 100)) e.value = 'Enter a percentage between 1 and 100';
    if (v.type === 'fixed' && (!Number.isFinite(v.value) || v.value <= 0)) e.value = 'Enter an amount greater than zero';
    if (!Number.isFinite(v.minSubtotal) || v.minSubtotal < 0) e.minSubtotal = 'Enter a valid amount';
    if (v.maxDiscount !== null && (!Number.isFinite(v.maxDiscount) || v.maxDiscount <= 0)) e.maxDiscount = 'Enter a valid amount';
    if (v.usageLimit !== null && (!Number.isInteger(v.usageLimit) || v.usageLimit < 1)) e.usageLimit = 'Whole numbers of 1 or more';
    if (v.startsAt && v.endsAt && v.endsAt < v.startsAt) e.endsAt = 'Must be after the start date';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setServerError(null);
    if (!validate()) return;
    try { await onSubmit({ ...v, code: v.code.trim().toUpperCase() }); } catch (err) { setServerError(errorMessage(err)); }
  };

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="space-y-6">
      {serverError && <p role="alert" className={cn('border border-danger/30 bg-danger/5 px-4 py-3', ERROR_TEXT)}>{serverError}</p>}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-2"><span className="eyebrow text-ink-muted">Code</span><Input value={v.code} onChange={(e) => set('code', e.target.value.toUpperCase())} placeholder="WELCOME10" className={field} maxLength={32} aria-invalid={!!errors.code} />{errors.code && <span className={ERROR_TEXT}>{errors.code}</span>}</label>
        <label className="flex flex-col gap-2"><span className="eyebrow text-ink-muted">Type</span>
          <select value={v.type} onChange={(e) => set('type', e.target.value as CouponType)} className={cn(field, 'select-chevron pr-9')}>{TYPES.map((t) => <option key={t.value} value={t.value} className="bg-surface text-ink">{t.label}</option>)}</select>
        </label>
      </div>
      {v.type !== 'freeship' && (
        <label className="flex flex-col gap-2 sm:max-w-xs">
          <span className="eyebrow text-ink-muted">{v.type === 'percent' ? 'Percentage off' : 'Amount off (USD)'}</span>
          <div className="relative"><Input type="number" step={v.type === 'percent' ? '1' : '0.01'} min="0" value={Number.isFinite(v.value) ? v.value : ''} onChange={(e) => set('value', num(e.target.value) ?? Number.NaN)} className={cn(field, v.type === 'fixed' ? 'pl-5' : 'pr-8')} aria-invalid={!!errors.value} />{v.type === 'fixed' && <span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-[12px] text-ink-muted">$</span>}{v.type === 'percent' && <span className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[12px] text-ink-muted">%</span>}</div>
          <span className={cn('text-[12px]', errors.value ? 'text-danger' : 'text-ink-muted')}>{errors.value ?? TYPES.find((t) => t.value === v.type)?.hint}</span>
        </label>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <label className="flex flex-col gap-2"><span className="eyebrow text-ink-muted">Minimum subtotal (USD)</span><div className="relative"><Input type="number" step="0.01" min="0" value={Number.isFinite(v.minSubtotal) ? v.minSubtotal : ''} onChange={(e) => set('minSubtotal', num(e.target.value) ?? 0)} className={cn(field, 'pl-5')} /><span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-[12px] text-ink-muted">$</span></div>{errors.minSubtotal && <span className={ERROR_TEXT}>{errors.minSubtotal}</span>}</label>
        {v.type === 'percent' && <label className="flex flex-col gap-2"><span className="eyebrow text-ink-muted">Max discount (USD)</span><div className="relative"><Input type="number" step="0.01" min="0" value={v.maxDiscount === null ? '' : v.maxDiscount} onChange={(e) => set('maxDiscount', num(e.target.value))} placeholder="No cap" className={cn(field, 'pl-5')} /><span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-[12px] text-ink-muted">$</span></div>{errors.maxDiscount && <span className={ERROR_TEXT}>{errors.maxDiscount}</span>}</label>}
        <label className="flex flex-col gap-2"><span className="eyebrow text-ink-muted">Usage limit</span><Input type="number" min="1" value={v.usageLimit ?? ''} onChange={(e) => set('usageLimit', num(e.target.value) === null ? null : Math.floor(Number(e.target.value)))} placeholder="Unlimited" className={field} />{errors.usageLimit && <span className={ERROR_TEXT}>{errors.usageLimit}</span>}</label>
        <label className="flex flex-col gap-2"><span className="eyebrow text-ink-muted">Starts</span><Input type="date" value={v.startsAt} onChange={(e) => set('startsAt', e.target.value)} className={field} /></label>
        <label className="flex flex-col gap-2"><span className="eyebrow text-ink-muted">Ends</span><Input type="date" value={v.endsAt} onChange={(e) => set('endsAt', e.target.value)} className={field} />{errors.endsAt && <span className={ERROR_TEXT}>{errors.endsAt}</span>}</label>
      </div>
      <Checkbox label="Active — can be applied at checkout" checked={v.isActive} onChange={(e) => set('isActive', e.target.checked)} />
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" loading={saving} icon={<Check className="h-4 w-4" strokeWidth={1.5} />}>{coupon ? 'Save coupon' : 'Create coupon'}</Button>
      </div>
    </form>
  );
}
