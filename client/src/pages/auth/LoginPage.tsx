import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm, type FieldPath, type UseFormSetError } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { ApiError, configApi } from '@/services';
import { useAuthStore } from '@/store/auth';
import { cn } from '@/lib/utils';
import { Button, Checkbox, FieldShell, ImageSmart, Input } from '@/components/ui';

// ---------------------------------------------------------------------------
// Shared auth layout & helpers (used by Signup / Forgot / Reset pages)
// ---------------------------------------------------------------------------

/** Split composition: tall editorial image with a serif quote on the left, the form card on a canvas field on the right. */
export function AuthLayout({ image, alt, quote, attribution, children }: { image: string; alt: string; quote: string; attribution: string; children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100svh-2rem)] grid-cols-1 pt-24 lg:grid-cols-12">
      <aside className="relative hidden lg:col-span-6 lg:block">
        <div className="relative h-full min-h-[540px] overflow-hidden bg-surface-2">
          <ImageSmart src={image} alt={alt} className="absolute inset-0 h-full w-full" sizes="50vw" priority />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-espresso/60 via-espresso/15 to-espresso/85" />
          <div className="absolute inset-x-0 top-0 p-10 xl:p-12">
            <span className="eyebrow text-ivory/90">AURA · Copenhagen</span>
          </div>
          <figure className="absolute inset-x-0 bottom-0 p-10 text-ivory xl:p-12">
            <blockquote className="max-w-md font-display text-[30px] leading-[1.12] xl:text-[36px]">{quote}</blockquote>
            <figcaption className="mt-4 text-[11px] uppercase tracking-[0.2em] text-ivory/80">{attribution}</figcaption>
          </figure>
        </div>
      </aside>
      <section className="flex items-center justify-center bg-canvas px-5 py-12 sm:px-10 lg:col-span-6 lg:px-16 lg:py-16">
        <div className="w-full max-w-[440px]">{children}</div>
      </section>
    </div>
  );
}

export function AuthCard({ eyebrow, title, description, children, footer }: { eyebrow: string; title: string; description?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div>
      <div className="mb-8">
        <span className="eyebrow text-accent">{eyebrow}</span>
        <h1 className="mt-3 text-display-sm text-ink">{title}</h1>
        {description && <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">{description}</p>}
      </div>
      <div className="border border-line bg-surface p-6 sm:p-8">{children}</div>
      {footer && <div className="mt-6 text-center text-[13px] text-ink-muted">{footer}</div>}
    </div>
  );
}

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & { label?: string; error?: string; show: boolean; onToggle: () => void };

/** FieldShell-based password input with a show/hide toggle. */
export function PasswordInput({ label, error, show, onToggle, className, id, ...rest }: PasswordInputProps) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <FieldShell label={label} error={error} htmlFor={inputId}>
      <div className="relative flex items-center">
        <input
          id={inputId}
          type={show ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          className={cn('h-11 w-full border-b bg-transparent pr-11 text-[15px] text-ink outline-none transition-colors duration-300 placeholder:text-ink-faint disabled:opacity-60', error ? 'border-danger' : 'border-line-strong focus:border-ink dark:focus:border-ivory', className)}
          {...rest}
        />
        <button type="button" onClick={onToggle} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-0 flex h-11 w-11 items-center justify-center text-ink-muted transition-colors hover:text-ink">
          {show ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
        </button>
      </div>
    </FieldShell>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] leading-relaxed text-danger" role="alert">
      {message}
    </p>
  );
}

/** Pushes `ApiError.details` onto the matching fields; returns a form-level message when the server did not name fields. */
export function applyServerErrors<T extends Record<string, unknown>>(err: unknown, setError: UseFormSetError<T>): string | null {
  const details = err instanceof ApiError ? err.details : undefined;
  if (details && Object.keys(details).length > 0) {
    for (const [field, message] of Object.entries(details)) {
      if (message) setError(field as FieldPath<T>, { type: 'server', message });
    }
    return null;
  }
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.';
}

/** Sends already-signed-in visitors to their account, but lets a just-completed login/signup choose its own destination. */
export function useRedirectIfAuthed(): () => void {
  const status = useAuthStore((s) => s.status);
  const navigate = useNavigate();
  const handled = useRef(false);
  useEffect(() => {
    if (status === 'authed' && !handled.current) {
      handled.current = true;
      navigate('/account', { replace: true });
    }
  }, [status, navigate]);
  return () => {
    handled.current = true;
  };
}

export function AuthDivider({ label }: { label: string }) {
  return (
    <div className="my-6 flex items-center gap-4 text-[11px] uppercase tracking-[0.18em] text-ink-muted">
      <span className="h-px flex-1 bg-line" />
      {label}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

const schema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
  remember: z.boolean(),
});
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const [show, setShow] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: configApi.get, staleTime: 60_000 });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '', remember: true } });
  const markHandled = useRedirectIfAuthed();
  const from = (location.state as { from?: string } | null)?.from ?? '/account';

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      markHandled();
      await login(v.email.trim().toLowerCase(), v.password);
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(applyServerErrors(err, setError));
    }
  });

  return (
    <AuthLayout image="/uploads/seed/bedroom-03.jpg" alt="A calm bedroom in washed linen and pale ash" quote="A room should feel like a long exhale — nothing that asks to be noticed, everything that lets you rest." attribution="AURA Studio · Bedroom Edit">
      <AuthCard
        eyebrow="Welcome back"
        title="Sign in to AURA"
        description="Your bag, saved rooms and orders are waiting for you."
        footer={
          <>
            New to AURA?{' '}
            <Link to="/signup" state={{ from }} className="link-underline font-semibold text-ink">
              Create an account
            </Link>
          </>
        }
      >
        {config?.googleAuth && (
          <>
            <Button type="button" full variant="outline" onClick={() => window.location.assign('/api/auth/google')} icon={<GoogleGlyph />}>
              Continue with Google
            </Button>
            <AuthDivider label="or with email" />
          </>
        )}
        <form onSubmit={onSubmit} noValidate className="space-y-6">
          <Input label="Email" type="email" autoComplete="email" placeholder="you@example.com" leading={<Mail className="h-4 w-4" strokeWidth={1.5} />} error={errors.email?.message} {...register('email')} />
          <PasswordInput label="Password" autoComplete="current-password" placeholder="Your password" show={show} onToggle={() => setShow((s) => !s)} error={errors.password?.message} {...register('password')} />
          <div className="flex items-center justify-between gap-4">
            <Checkbox label="Remember me" {...register('remember')} />
            <Link to="/forgot-password" className="link-underline text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-muted hover:text-ink">
              Forgot password?
            </Link>
          </div>
          <FormError message={formError} />
          <Button type="submit" full size="lg" loading={isSubmitting} icon={<Lock className="h-4 w-4" />}>
            Sign in
          </Button>
        </form>
      </AuthCard>
    </AuthLayout>
  );
}

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path fill="currentColor" d="M21.35 11.1h-9.17v2.9h5.3c-.23 1.3-1.46 3.8-5.3 3.8a5.8 5.8 0 1 1 0-11.6c1.7 0 2.85.73 3.5 1.36l2.39-2.3A9.6 9.6 0 0 0 12.18 3a9.6 9.6 0 1 0 0 19.2c5.54 0 9.22-3.9 9.22-9.39 0-.63-.07-1.1-.15-1.6z" />
    </svg>
  );
}
