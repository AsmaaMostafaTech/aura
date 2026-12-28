import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Phone, User } from 'lucide-react';
import { authApi } from '@/services';
import { useAuthStore } from '@/store/auth';
import { Button, Input } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { applyServerErrors, FormError } from '@/pages/auth/LoginPage';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name'),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[+\d][\d\s().-]{5,}$/.test(v), 'Enter a valid phone number'),
});
type Values = z.infer<typeof schema>;

/** Name + phone. On success the auth store is updated so the navbar initials follow immediately. */
export function ProfileForm() {
  const user = useAuthStore((s) => s.user);
  const { toast } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: user?.name ?? '', phone: user?.phone ?? '' },
  });
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = form;

  const mutation = useMutation({
    // An empty string is normalised to null by the API.
    mutationFn: (v: Values) => authApi.updateProfile({ name: v.name.trim(), phone: v.phone.trim() }),
    onSuccess: (updated) => {
      useAuthStore.setState({ user: updated });
      reset({ name: updated.name, phone: updated.phone ?? '' });
      setFormError(null);
      toast({ title: 'Profile updated', kind: 'success' });
    },
    onError: (err) => {
      const message = applyServerErrors(err, setError);
      if (message) setFormError(message);
      toast({ title: 'Could not update your profile', description: message ?? 'Please check the highlighted fields.', kind: 'error' });
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Input label="Full name" autoComplete="name" leading={<User className="h-4 w-4" strokeWidth={1.5} />} error={errors.name?.message} {...register('name')} />
        <Input label="Phone" type="tel" autoComplete="tel" placeholder="Optional" leading={<Phone className="h-4 w-4" strokeWidth={1.5} />} error={errors.phone?.message} {...register('phone')} />
      </div>
      <Input label="Email" type="email" value={user?.email ?? ''} disabled hint="Email changes are handled by the concierge." />
      <FormError message={formError} />
      <div className="flex items-center gap-4 border-t border-line pt-6">
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Save changes
        </Button>
        <button type="button" onClick={() => reset()} disabled={!isDirty || isSubmitting} className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-muted transition-colors hover:text-ink disabled:opacity-40">
          Discard
        </button>
      </div>
    </form>
  );
}
