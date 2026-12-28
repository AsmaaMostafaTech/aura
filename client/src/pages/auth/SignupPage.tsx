import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Lock, Mail, User } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { cn } from '@/lib/utils';
import { Button, Checkbox, Input } from '@/components/ui';
import { applyServerErrors, AuthCard, AuthLayout, FormError, PasswordInput } from './LoginPage';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name'),
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'Use at least 8 characters'),
  terms: z.boolean().refine((v) => v, 'Please accept the terms to continue'),
});
type Values = z.infer<typeof schema>;

const RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'Upper and lower case letters', test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { label: 'A number or symbol', test: (p) => /[\d\W]/.test(p) },
];

export function PasswordStrength({ value }: { value: string }) {
  if (!value) return null;
  const score = RULES.filter((r) => r.test(value)).length;
  return (
    <ul className="mt-3 space-y-1.5" aria-live="polite">
      {RULES.map((r) => {
        const ok = r.test(value);
        return (
          <li key={r.label} className={cn('flex items-center gap-2 text-[12px] transition-colors', ok ? 'text-success' : 'text-ink-muted')}>
            <span className={cn('flex h-3.5 w-3.5 items-center justify-center rounded-full border', ok ? 'border-success bg-success text-canvas' : 'border-line-strong')}>
              {ok && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
            </span>
            {r.label}
          </li>
        );
      })}
      <li className="pt-1 text-[11px] uppercase tracking-[0.16em]">
        Strength: <span className={score === RULES.length ? 'text-success' : score === 2 ? 'text-warning' : 'text-danger'}>{score === RULES.length ? 'Strong' : score === 2 ? 'Good' : 'Weak'}</span>
      </li>
    </ul>
  );
}

export default function SignupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const signup = useAuthStore((s) => s.signup);
  const [show, setShow] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '', terms: false } });
  const password = watch('password');
  const from = (location.state as { from?: string } | null)?.from ?? '/account';

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      await signup(v.name.trim(), v.email.trim().toLowerCase(), v.password);
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(applyServerErrors(err, setError));
    }
  });

  return (
    <AuthLayout image="/uploads/seed/living-02.jpg" alt="A sunlit living room with an oak sideboard and a linen sofa" quote="Make space for beautiful living — buy fewer things, choose them slowly, and keep them for decades." attribution="AURA Studio · Our promise">
      <AuthCard
        eyebrow="Join AURA"
        title="Create your account"
        description="Save rooms, follow collections and follow every order from workshop to door."
        footer={
          <>
            Already have an account?{' '}
            <Link to="/login" state={{ from }} className="link-underline font-semibold text-ink">
              Sign in
            </Link>
          </>
        }
      >
        <form onSubmit={onSubmit} noValidate className="space-y-6">
          <Input label="Full name" autoComplete="name" placeholder="Jane Doe" leading={<User className="h-4 w-4" strokeWidth={1.5} />} error={errors.name?.message} {...register('name')} />
          <Input label="Email" type="email" autoComplete="email" placeholder="you@example.com" leading={<Mail className="h-4 w-4" strokeWidth={1.5} />} error={errors.email?.message} {...register('email')} />
          <div>
            <PasswordInput label="Password" autoComplete="new-password" placeholder="At least 8 characters" show={show} onToggle={() => setShow((s) => !s)} error={errors.password?.message} {...register('password')} />
            <PasswordStrength value={password ?? ''} />
          </div>
          <div>
            <Checkbox label="I agree to the Terms of Service and the Privacy Policy" {...register('terms')} />
            {errors.terms?.message && (
              <p className="mt-2 text-[12px] text-danger" role="alert">
                {errors.terms.message}
              </p>
            )}
          </div>
          <FormError message={formError} />
          <Button type="submit" full size="lg" loading={isSubmitting} icon={<Lock className="h-4 w-4" />}>
            Create account
          </Button>
        </form>
      </AuthCard>
    </AuthLayout>
  );
}
