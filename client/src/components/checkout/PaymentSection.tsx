import { useEffect, useRef, useState } from 'react';
import { loadStripe, type Appearance, type Stripe, type StripeElements, type StripePaymentElement } from '@stripe/stripe-js';
import { AlertTriangle, Lock, RefreshCw } from 'lucide-react';
import { formatPrice } from '@/lib/utils';
import { useThemeStore } from '@/store/theme';
import { Button, ErrorState, Skeleton } from '@/components/ui';

interface PaymentSectionProps {
  clientSecret: string;
  publishableKey: string;
  amount: number;
  /** Where Stripe should return the buyer if their bank requires an authentication redirect. */
  returnUrl: string;
  onPaid: () => void;
  onError?: (message: string) => void;
}

const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Manrope:wght@400;500;600;700&display=swap';

/** Reads the live design tokens so Stripe Elements follows light/dark mode without duplicating palette values. */
function readToken(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export function buildStripeAppearance(): Appearance {
  const ink = readToken('--ink', '#252525');
  const surface = readToken('--surface', '#fffdf9');
  const muted = readToken('--ink-muted', '#7a7266');
  const faint = readToken('--ink-faint', '#a69d90');
  const line = readToken('--line-strong', 'rgba(48,40,32,0.28)');
  const danger = readToken('--danger', '#b5543d');
  const accent = readToken('--accent', '#a58b68');
  return {
    theme: 'stripe',
    variables: {
      colorPrimary: ink,
      colorBackground: surface,
      colorText: ink,
      colorTextSecondary: muted,
      colorTextPlaceholder: faint,
      colorDanger: danger,
      colorSuccess: readToken('--success', '#5f7f5a'),
      fontFamily: '"Manrope", system-ui, sans-serif',
      fontSizeBase: '14px',
      fontSizeSm: '12px',
      fontWeightNormal: '400',
      fontWeightMedium: '600',
      spacingUnit: '4px',
      borderRadius: '2px',
    },
    rules: {
      '.Input': {
        border: `1px solid ${line}`,
        boxShadow: 'none',
        backgroundColor: surface,
        textColor: ink,
        transition: 'border-color 200ms ease',
      },
      '.Input:focus': { border: `1px solid ${ink}`, boxShadow: 'none' },
      '.Input--invalid': { borderColor: danger, boxShadow: 'none' },
      '.Label': { color: muted, fontWeight: '600', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.12em' },
      '.Text': { color: ink },
      '.Text--danger': { color: danger },
      '.Tab': { color: muted, borderColor: line },
      '.Tab--selected': { color: ink, borderColor: ink },
      '.TabLabel--selected': { color: ink },
      '.AccordionItem': { borderColor: line, boxShadow: 'none', backgroundColor: surface },
      '.Block': { padding: '12px' },
      '.Divider': { backgroundColor: line },
      '.P-AccordionItemCheckbox': { backgroundColor: accent },
    },
  };
}

/** Stripe Elements payment: mounts PaymentElement on a clientSecret and confirms without leaving the page. */
export function PaymentSection({ clientSecret, publishableKey, amount, returnUrl, onPaid, onError }: PaymentSectionProps) {
  const theme = useThemeStore((s) => s.theme);
  const [stripe, setStripe] = useState<Stripe | null>(null);
  const [elements, setElements] = useState<StripeElements | null>(null);
  const [ready, setReady] = useState(false);
  const [complete, setComplete] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState<string | null>(null);
  const mountRef = useRef<HTMLDivElement>(null);

  // Load Stripe.js and create the Elements group once we have a client secret.
  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setComplete(false);
    setError(null);
    setLoadFailed(null);
    setStripe(null);
    setElements(null);
    loadStripe(publishableKey)
      .then((s) => {
        if (cancelled) return;
        if (!s) {
          setLoadFailed('Stripe could not be loaded. Check your connection and try again.');
          return;
        }
        setStripe(s);
        setElements(s.elements({ clientSecret, appearance: buildStripeAppearance(), fonts: [{ cssSrc: FONT_CSS }], loader: 'auto', locale: 'en' }));
      })
      .catch(() => {
        if (!cancelled) setLoadFailed('Stripe could not be loaded. Check your connection and try again.');
      });
    return () => {
      cancelled = true;
    };
  }, [clientSecret, publishableKey]);

  // Re-brand the mounted elements when the theme flips.
  useEffect(() => {
    if (elements) elements.update({ appearance: buildStripeAppearance() });
  }, [elements, theme]);

  // Mount / destroy the PaymentElement.
  useEffect(() => {
    const node = mountRef.current;
    if (!elements || !node) return;
    let el: StripePaymentElement | null = null;
    try {
      el = elements.create('payment', { layout: 'auto' });
      el.on('ready', () => setReady(true));
      el.on('change', (e) => {
        // Field-level errors are rendered inside the PaymentElement itself; we only track completeness.
        setComplete(e.complete);
        setError(null);
      });
      el.mount(node);
    } catch {
      setLoadFailed('The payment form could not be displayed. Please try again.');
    }
    return () => {
      el?.destroy();
      el = null;
    };
  }, [elements]);

  const pay = async () => {
    if (!stripe || !elements) return;
    setProcessing(true);
    setError(null);
    try {
      const result = await stripe.confirmPayment({ elements, confirmParams: { return_url: returnUrl }, redirect: 'if_required' });
      if (result.error) {
        const message = result.error.message ?? 'Your card could not be confirmed.';
        setError(message);
        onError?.(message);
        return;
      }
      if (result.paymentIntent && !['succeeded', 'processing', 'requires_capture', 'requires_action'].includes(result.paymentIntent.status)) {
        const message = 'Your payment could not be completed. Please try another card.';
        setError(message);
        onError?.(message);
        return;
      }
      onPaid();
    } catch {
      const message = 'We lost contact with the payment provider. Please try again.';
      setError(message);
      onError?.(message);
    } finally {
      setProcessing(false);
    }
  };

  if (loadFailed) {
    return (
      <div className="space-y-4">
        <ErrorState message={loadFailed} onRetry={() => window.location.reload()} className="border border-line py-10" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-line pb-4">
        <span className="eyebrow text-ink-muted">Card</span>
        <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-ink-muted">
          <Lock className="h-3 w-3" strokeWidth={1.5} /> Secured by Stripe
        </span>
      </div>
      <div className="min-h-[150px]" aria-busy={!ready}>
        <div ref={mountRef} className={ready ? 'block' : 'hidden'} />
        {!ready && !error && (
          <div className="space-y-4" aria-hidden>
            <Skeleton className="h-11 w-full" />
            <div className="grid grid-cols-2 gap-4">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          </div>
        )}
      </div>
      {error && (
        <p className="flex items-start gap-2 text-[13px] leading-relaxed text-danger" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} /> {error}
        </p>
      )}
      <Button type="button" size="lg" full loading={processing} disabled={!ready || !complete} icon={<Lock className="h-4 w-4" />} onClick={pay}>
        {processing ? 'Confirming payment' : `Pay ${formatPrice(amount)}`}
      </Button>
      {!ready && !loadFailed && (
        <p className="flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.16em] text-ink-muted">
          <RefreshCw className="h-3 w-3 animate-spin" strokeWidth={1.5} /> Loading secure payment form
        </p>
      )}
      <p className="text-center text-[11px] uppercase tracking-[0.16em] text-ink-muted">Your card details never touch AURA servers</p>
    </div>
  );
}
