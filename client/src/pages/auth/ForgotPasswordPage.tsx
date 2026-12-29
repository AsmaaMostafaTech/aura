import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { authApi } from '@/services';
import { Button, Input } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { applyServerErrors, AuthCard, AuthLayout, FormError } from './LoginPage';

const schema = z.object({ email: z.email('Enter a valid email address') });
type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [sent, setSent] = useState<string | null>(null);
  const [devUrl, setDevUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      const res = await authApi.forgotPassword(v.email.trim().toLowerCase());
      if (res.emailUnavailable) {
        setFormError('Password reset by email is not available on this demo site.');
        return;
      }
      setSent(v.email.trim().toLowerCase());
      setDevUrl(res.devResetUrl ?? null);
      toast({ title: 'Reset link sent', description: 'Check your inbox for a link to choose a new password.', kind: 'success' });
    } catch (err) {
      setFormError(applyServerErrors(err, setError));
    }
  });

  /** The dev link points at the configured client origin; route to it in-app so it works on any port. */
  const openDevReset = () => {
    if (!devUrl) return;
    const token = new URL(devUrl).searchParams.get('token');
    navigate(token ? `/reset-password?token=${encodeURIComponent(token)}` : devUrl);
  };

  return (
    <AuthLayout image="/uploads/seed/living-05.jpg" alt="A quiet reading corner with an armchair and a brass floor lamp" quote="Everything we make is meant to be repaired, re-oiled and re-loved — never replaced." attribution="AURA Studio · Care">
      <AuthCard eyebrow="Account recovery" title="Forgot your password?" description="Enter the email you signed up with and we will send you a secure link to choose a new one.">
        {sent ? (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-success/10 text-success">
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div>
                <p className="text-[15px] font-semibold text-ink">Check your inbox</p>
                <p className="mt-1 text-[14px] leading-relaxed text-ink-muted">
                  If an account exists for <span className="text-ink">{sent}</span>, a reset link is on its way. It expires in 30 minutes.
                </p>
              </div>
            </div>
            {devUrl && (
              <button type="button" onClick={openDevReset} className="flex w-full items-center justify-between border border-dashed border-line-strong px-4 py-3 text-left text-[12px] text-ink-muted transition-colors hover:border-ink hover:text-ink">
                <span className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4" strokeWidth={1.5} /> Developer mode: open reset link
                </span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
            <Button
              type="button"
              full
              variant="outline"
              onClick={() => {
                setSent(null);
                setDevUrl(null);
              }}
            >
              Use a different email
            </Button>
            <p className="text-center text-[13px] text-ink-muted">
              Remembered it?{' '}
              <Link to="/login" className="link-underline font-semibold text-ink">
                Back to sign in
              </Link>
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-6">
            <Input label="Email" type="email" autoComplete="email" placeholder="you@example.com" leading={<Mail className="h-4 w-4" strokeWidth={1.5} />} error={errors.email?.message} {...register('email')} />
            <FormError message={formError} />
            <Button type="submit" full size="lg" loading={isSubmitting} iconRight={<ArrowRight className="h-4 w-4" />}>
              Send reset link
            </Button>
            <p className="text-center text-[13px] text-ink-muted">
              <Link to="/login" className="link-underline font-semibold text-ink">
                Back to sign in
              </Link>
            </p>
          </form>
        )}
      </AuthCard>
    </AuthLayout>
  );
}
