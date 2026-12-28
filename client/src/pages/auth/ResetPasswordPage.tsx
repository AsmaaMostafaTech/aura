import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { authApi } from '@/services';
import { Button } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { applyServerErrors, AuthCard, AuthLayout, FormError, PasswordInput } from './LoginPage';

const schema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string().min(1, 'Confirm your new password'),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
type Values = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const { toast } = useToast();
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } });

  if (!token) return <Navigate to="/forgot-password" replace />;

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      await authApi.resetPassword(token, v.password);
      setDone(true);
      toast({ title: 'Password updated', description: 'Sign in with your new password.', kind: 'success' });
      window.setTimeout(() => navigate('/login', { replace: true }), 1800);
    } catch (err) {
      setFormError(applyServerErrors(err, setError));
    }
  });

  return (
    <AuthLayout image="/uploads/seed/bedroom-05.jpg" alt="A bedroom with linen bedding in soft morning light" quote="Care is the quietest form of luxury — a second life for the things you love." attribution="AURA Studio · Care">
      <AuthCard eyebrow="Account recovery" title="Choose a new password" description="Pick something only you would know. Eight characters or more.">
        {done ? (
          <div className="flex flex-col items-center space-y-5 py-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center bg-success/10 text-success">
              <CheckCircle2 className="h-6 w-6" strokeWidth={1.5} />
            </span>
            <p className="font-display text-[24px] text-ink">Your password has been updated.</p>
            <p className="text-[14px] text-ink-muted">Taking you to sign in…</p>
            <Button to="/login" icon={<KeyRound className="h-4 w-4" />}>
              Sign in now
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-6">
            <PasswordInput label="New password" autoComplete="new-password" placeholder="At least 8 characters" show={show} onToggle={() => setShow((s) => !s)} error={errors.password?.message} {...register('password')} />
            <PasswordInput label="Confirm new password" autoComplete="new-password" placeholder="Repeat your password" show={show} onToggle={() => setShow((s) => !s)} error={errors.confirm?.message} {...register('confirm')} />
            <FormError message={formError} />
            <Button type="submit" full size="lg" loading={isSubmitting} icon={<KeyRound className="h-4 w-4" />}>
              Update password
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
