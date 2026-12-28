import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound } from 'lucide-react';
import { authApi } from '@/services';
import { Button } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { applyServerErrors, FormError, PasswordInput } from '@/pages/auth/LoginPage';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string().min(1, 'Confirm your new password'),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ['newPassword'], message: 'Choose a password different from your current one' });
type Values = z.infer<typeof schema>;

export function PasswordForm() {
  const { toast } = useToast();
  const [show, setShow] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { currentPassword: '', newPassword: '', confirm: '' } });

  const mutation = useMutation({
    mutationFn: (v: Values) => authApi.updateProfile({ currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: () => {
      reset();
      setFormError(null);
      toast({ title: 'Password updated', description: 'Use your new password next time you sign in.', kind: 'success' });
    },
    onError: (err) => {
      const message = applyServerErrors(err, setError);
      if (message) setFormError(message);
      toast({ title: 'Password not changed', description: message ?? 'Please check the highlighted fields.', kind: 'error' });
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-6">
      <PasswordInput label="Current password" autoComplete="current-password" show={show} onToggle={() => setShow((s) => !s)} error={errors.currentPassword?.message} {...register('currentPassword')} />
      <PasswordInput label="New password" autoComplete="new-password" placeholder="At least 8 characters" show={show} onToggle={() => setShow((s) => !s)} error={errors.newPassword?.message} {...register('newPassword')} />
      <PasswordInput label="Confirm new password" autoComplete="new-password" show={show} onToggle={() => setShow((s) => !s)} error={errors.confirm?.message} {...register('confirm')} />
      <FormError message={formError} />
      <div className="flex items-center gap-4 border-t border-line pt-6">
        <Button type="submit" loading={isSubmitting} icon={<KeyRound className="h-4 w-4" />}>
          Update password
        </Button>
      </div>
    </form>
  );
}
