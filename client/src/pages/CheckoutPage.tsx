import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Lock } from 'lucide-react';
import type { CheckoutInput, CreateOrderResult, PaymentMethod } from '@shared/types';
import { ApiError, checkoutApi, configApi } from '@/services';
import { useAuthStore } from '@/store/auth';
import { useCartStore } from '@/store/cart';
import { cn, formatPrice, sleep } from '@/lib/utils';
import { Button, ErrorState, Skeleton } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { AddressForm, defaultAddressValues, toAddress, type AddressFormValues } from '@/components/checkout/AddressForm';
import { DeliveryOptions, composeNotes, type DeliveryChoice } from '@/components/checkout/DeliveryOptions';
import { OrderSummary, useCoupon } from '@/components/checkout/OrderSummary';
import { PaymentSection } from '@/components/checkout/PaymentSection';
import { TestPaymentPanel } from '@/components/checkout/TestPaymentPanel';

const STEPS = ['Shipping', 'Delivery', 'Payment'] as const;
const ease = [0.16, 1, 0.3, 1] as const;

export default function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const user = useAuthStore((s) => s.user);
  const lines = useCartStore((s) => s.lines);
  const subtotal = useCartStore((s) => s.lines.reduce((n, l) => n + l.price * l.quantity, 0));
  const { totals } = useCoupon(subtotal);

  const [step, setStep] = useState(0);
  const [shipping, setShipping] = useState<AddressFormValues | null>(() => defaultAddressValues(user));
  const [delivery, setDelivery] = useState<DeliveryChoice>('whiteglove');
  const [notes, setNotes] = useState('');
  const [created, setCreated] = useState<CreateOrderResult | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const completed = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const { data: config, isLoading: configLoading, error: configError, refetch: refetchConfig } = useQuery({ queryKey: ['config'], queryFn: configApi.get, staleTime: 60_000 });

  const buildBody = (paymentMethod: PaymentMethod): CheckoutInput => {
    if (!shipping) throw new Error('Add a shipping address to continue.');
    return {
      items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, options: Object.fromEntries(l.options.map((o) => [o.optionId, o.valueId])) })),
      shippingAddress: toAddress(shipping),
      couponCode: useCartStore.getState().coupon?.code ?? null,
      paymentMethod,
      saveAddress: shipping.saveAddress,
      notes: composeNotes(delivery, notes),
    };
  };

  const createOrder = useMutation({ mutationFn: (paymentMethod: PaymentMethod) => checkoutApi.createOrder(buildBody(paymentMethod)) });
  const pay = useMutation({ mutationFn: (id: string) => checkoutApi.pay(id) });
  const cancelOrder = useMutation({ mutationFn: (id: string) => checkoutApi.cancel(id) });

  const complete = (orderId: string) => {
    if (completed.current) return;
    completed.current = true;
    useCartStore.getState().clear();
    void queryClient.invalidateQueries({ queryKey: ['orders'] });
    navigate(`/order/${orderId}/confirmation`, { replace: true });
  };

  const onOrderError = (err: unknown) => {
    const message = err instanceof Error ? err.message : 'We could not place your order. Please try again.';
    setFormError(message);
    const details = err instanceof ApiError ? err.details : undefined;
    if (details?.couponCode) setCouponError(details.couponCode);
    toast({ title: 'Order not placed', description: message, kind: 'error' });
  };

  const resetErrors = () => {
    setFormError(null);
    setCouponError(null);
  };

  const placeTestOrder = async () => {
    resetErrors();
    try {
      const result = created ?? (await createOrder.mutateAsync('test'));
      if (!created) setCreated(result);
      const paid = await pay.mutateAsync(result.order.id);
      if (alive.current) complete(paid.id);
    } catch (err) {
      onOrderError(err);
    }
  };

  const beginStripe = async () => {
    resetErrors();
    try {
      setCreated(await createOrder.mutateAsync('stripe'));
    } catch (err) {
      onOrderError(err);
    }
  };

  const onStripePaid = async (orderId: string) => {
    setPolling(true);
    for (let i = 0; i < 10; i++) {
      await sleep(2000);
      try {
        const order = await checkoutApi.order(orderId);
        if (order.paymentStatus === 'paid') break;
      } catch {
        /* the webhook may still be in flight — keep polling */
      }
    }
    if (alive.current) {
      setPolling(false);
      complete(orderId);
    }
  };

  const cancelAndEdit = async () => {
    if (!created) return;
    try {
      await cancelOrder.mutateAsync(created.order.id);
      setCreated(null);
      resetErrors();
      toast({ title: 'Order released', description: 'You can now adjust your details and pay again.', kind: 'info' });
    } catch (err) {
      onOrderError(err);
    }
  };

  if (lines.length === 0 && !completed.current) return <Navigate to="/bag" replace />;

  const busy = createOrder.isPending || pay.isPending || polling;
  const canEdit = !created;
  const provider = config?.payment.provider;
  const shippingSummary = shipping?.line1 ? `${shipping.fullName} · ${shipping.city}, ${shipping.country}` : null;
  const deliverySummary = delivery === 'scheduled' ? 'Scheduled delivery + assembly' : 'White-glove delivery';

  const goTo = (i: number) => {
    resetErrors();
    setStep(i);
  };

  return (
    <div className="container-x pt-28">
      {busy && <PageLoaderLike label={polling ? 'Confirming your payment' : 'Placing your order'} />}
      <header className="border-b border-line pb-10">
        <span className="eyebrow text-accent">Checkout</span>
        <h1 className="mt-4 text-display-md text-ink text-balance">Almost home.</h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-muted">Three quiet steps. Your details are never shared, and nothing is charged until you confirm.</p>
      </header>

      <div className="grid gap-14 py-12 lg:grid-cols-12 lg:gap-10 lg:py-16">
        <section className="lg:col-span-8" aria-label="Checkout steps">
          <ol>
            <Step index={0} title={STEPS[0]} active={step === 0} done={!!shipping?.line1 && step > 0} summary={shippingSummary} canJump={canEdit} onJump={() => goTo(0)}>
              {step === 0 && (
                <StepBody>
                  <AddressForm defaultValues={shipping ?? undefined} formError={formError} onSubmit={(v) => { setShipping(v); resetErrors(); setStep(1); }} />
                </StepBody>
              )}
            </Step>
            <Step index={1} title={STEPS[1]} active={step === 1} done={step > 1} summary={step > 1 ? deliverySummary : null} canJump={canEdit && !!shipping?.line1} onJump={() => goTo(1)}>
              {step === 1 && (
                <StepBody>
                  <DeliveryOptions value={delivery} onChange={setDelivery} subtotal={subtotal} notes={notes} onNotesChange={setNotes} />
                  {formError && (
                    <p className="mt-6 text-[13px] text-danger" role="alert">
                      {formError}
                    </p>
                  )}
                  <StepActions onBack={() => goTo(0)} onNext={() => goTo(2)} nextLabel="Continue to payment" />
                </StepBody>
              )}
            </Step>
            <Step index={2} title={STEPS[2]} active={step === 2} done={false} summary={created ? `Order ${created.order.number} · ${formatPrice(created.order.total)}` : null} canJump={canEdit && !!shipping?.line1} onJump={() => goTo(2)} last>
              {step === 2 && (
                <StepBody>
                  {configLoading ? (
                    <Skeleton className="h-40 w-full" />
                  ) : configError || !config ? (
                    <ErrorState message="We could not load payment options." onRetry={() => refetchConfig()} />
                  ) : provider === 'stripe' && created?.payment.clientSecret && created.payment.publishableKey ? (
                    <div className="space-y-6">
                      <div className="flex items-center justify-between border-b border-line pb-4">
                        <span className="eyebrow text-ink-muted">Order {created.order.number}</span>
                        <span className="font-display text-[22px] text-ink tabular">{formatPrice(created.order.total)}</span>
                      </div>
                      <PaymentSection
                        clientSecret={created.payment.clientSecret}
                        publishableKey={created.payment.publishableKey}
                        amount={created.order.total}
                        returnUrl={`${window.location.origin}/order/${created.order.id}/confirmation`}
                        onPaid={() => onStripePaid(created.order.id)}
                        onError={() => undefined}
                      />
                      {!cancelOrder.isPending && (
                        <button onClick={cancelAndEdit} className="link-underline text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
                          Cancel this order and edit my details
                        </button>
                      )}
                    </div>
                  ) : provider === 'stripe' ? (
                    <div className="space-y-6">
                      <div className="flex items-start gap-4 border border-line bg-surface-2/60 p-5" role="note">
                        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.5} />
                        <div>
                          <p className="text-[14px] font-semibold text-ink">Secure payment by Stripe</p>
                          <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">Your order is reserved first, then you enter card details in Stripe's encrypted form. Nothing is charged until your bank approves it.</p>
                        </div>
                      </div>
                      {formError && (
                        <p className="text-[13px] text-danger" role="alert">
                          {formError}
                        </p>
                      )}
                      <Button type="button" size="lg" full loading={createOrder.isPending} icon={<Lock className="h-4 w-4" />} onClick={beginStripe}>
                        Place order · {formatPrice(totals.total)}
                      </Button>
                    </div>
                  ) : (
                    <TestPaymentPanel amount={totals.total} paymentMethod="test" loading={createOrder.isPending || pay.isPending} onPay={placeTestOrder} error={formError} />
                  )}
                  {canEdit && step === 2 && provider !== 'stripe' && (
                    <div className="mt-6">
                      <BackLink onClick={() => goTo(1)} />
                    </div>
                  )}
                </StepBody>
              )}
            </Step>
          </ol>
        </section>

        <aside className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <OrderSummary lines={lines} subtotal={subtotal} couponError={couponError} className="lg:w-[420px]" />
          </div>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function PageLoaderLike({ label }: { label: string }) {
  return (
    <div className="fixed inset-0 z-[130] flex flex-col items-center justify-center bg-canvas/95 backdrop-blur-sm" aria-busy aria-live="polite">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} className="flex items-end gap-[0.18em] font-display text-[44px] leading-none tracking-[0.3em] text-ink sm:text-[64px]">
        {'AURA'.split('').map((c, i) => (
          <motion.span key={i} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.08 * i, duration: 0.8, ease }}>
            {c}
          </motion.span>
        ))}
      </motion.div>
      <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.3, duration: 1.1, ease: [0.65, 0, 0.35, 1] }} className="mt-4 h-px w-32 origin-left bg-accent" />
      <p className="eyebrow mt-6 text-ink-muted">{label}</p>
    </div>
  );
}

function Step({ index, title, active, done, summary, canJump, onJump, last, children }: { index: number; title: string; active: boolean; done: boolean; summary: string | null; canJump: boolean; onJump: () => void; last?: boolean; children?: ReactNode }) {
  return (
    <li className="flex gap-5 sm:gap-7">
      <div className="flex flex-col items-center">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold tabular transition-colors duration-500', done ? 'border-ink bg-ink text-canvas' : active ? 'border-ink text-ink' : 'border-line-strong text-ink-muted')}>
          {done ? <Check className="h-4 w-4" strokeWidth={2} /> : index + 1}
        </span>
        {!last && <span className={cn('my-2 w-px flex-1 bg-line transition-colors duration-500', done && 'bg-ink/40')} />}
      </div>
      <div className={cn('min-w-0 flex-1', !last && 'pb-10')}>
        <button type="button" onClick={onJump} disabled={!canJump || active} className="flex w-full flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-left disabled:cursor-default">
          <span>
            <span className="eyebrow text-ink-muted">Step 0{index + 1}</span>
            <span className={cn('ml-3 font-display text-[24px] leading-tight', active || done ? 'text-ink' : 'text-ink-muted')}>{title}</span>
          </span>
          {summary && !active && (
            <span className="flex items-center gap-3 text-[13px] text-ink-muted">
              <span className="truncate">{summary}</span>
              {canJump && <span className="link-underline text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">Edit</span>}
            </span>
          )}
        </button>
        <AnimatePresence mode="wait" initial={false}>
          {active && (
            <motion.div key={title} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, ease }} className="mt-8">
              {children}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </li>
  );
}

function StepBody({ children }: { children: ReactNode }) {
  return <div className="max-w-2xl">{children}</div>;
}

function StepActions({ onBack, onNext, nextLabel }: { onBack: () => void; onNext: () => void; nextLabel: string }) {
  return (
    <div className="mt-10 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
      <BackLink onClick={onBack} />
      <Button type="button" size="lg" onClick={onNext} iconRight={<ArrowRight className="h-4 w-4" />}>
        {nextLabel}
      </Button>
    </div>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="link-underline flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted hover:text-ink">
      <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Back
    </button>
  );
}
