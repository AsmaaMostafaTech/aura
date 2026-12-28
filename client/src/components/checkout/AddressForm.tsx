import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useId } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Address, User } from '@shared/types';
import { Button, Checkbox, Input, Select } from '@/components/ui';

/** Curated shipping destinations for the white-glove network. */
export const COUNTRIES = [
  'United States',
  'Canada',
  'United Kingdom',
  'Denmark',
  'Germany',
  'France',
  'Netherlands',
  'Belgium',
  'Sweden',
  'Norway',
  'Italy',
  'Spain',
  'Switzerland',
  'Australia',
].map((c) => ({ value: c, label: c }));

const schema = z.object({
  email: z.email('Enter a valid email address'),
  fullName: z.string().trim().min(2, 'Enter the recipient’s full name'),
  phone: z
    .string()
    .trim()
    .min(7, 'Enter a phone number for the delivery team')
    .regex(/^[+\d][\d\s().-]{5,}$/, 'Enter a valid phone number'),
  line1: z.string().trim().min(3, 'Enter a street address'),
  line2: z.string().trim().optional(),
  country: z.string().min(1, 'Select a country'),
  city: z.string().trim().min(2, 'Enter a city'),
  state: z.string().trim().optional(),
  postalCode: z.string().trim().min(3, 'Enter a postal code'),
  saveAddress: z.boolean(),
});

export type AddressFormValues = z.infer<typeof schema>;
export type AddressPayload = Address;

/** Shape posted as `shippingAddress`. The API has no email field on Address; the order's email comes from the account. */
export function toAddress(v: AddressFormValues): AddressPayload {
  return {
    fullName: v.fullName.trim(),
    line1: v.line1.trim(),
    line2: v.line2?.trim() || null,
    city: v.city.trim(),
    state: v.state?.trim() ?? '',
    postalCode: v.postalCode.trim(),
    country: v.country,
    phone: v.phone.trim(),
  };
}

export function defaultAddressValues(user: Pick<User, 'name' | 'email' | 'phone'> | null): AddressFormValues {
  return {
    email: user?.email ?? '',
    fullName: user?.name ?? '',
    phone: user?.phone ?? '',
    line1: '',
    line2: '',
    country: '',
    city: '',
    state: '',
    postalCode: '',
    saveAddress: true,
  };
}

interface AddressFormProps {
  defaultValues?: AddressFormValues;
  onSubmit: (values: AddressFormValues) => void;
  submitLabel?: string;
  formError?: string | null;
  submitting?: boolean;
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
      <div id={id} className="eyebrow mb-1 text-ink-muted sm:col-span-2">
        {label}
      </div>
      {children}
    </div>
  );
}

export function AddressForm({ defaultValues, onSubmit, submitLabel = 'Continue to delivery', formError, submitting }: AddressFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues ?? defaultAddressValues(null),
  });
  const err = (k: keyof AddressFormValues) => (errors[k]?.message as string | undefined) ?? undefined;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
      <Group label="Contact">
        <div className="sm:col-span-2">
          <Input label="Email" type="email" autoComplete="email" placeholder="you@example.com" error={err('email')} {...register('email')} />
        </div>
        <div>
          <Input label="Full name" autoComplete="name" placeholder="Jane Doe" error={err('fullName')} {...register('fullName')} />
        </div>
        <div>
          <Input label="Phone" type="tel" autoComplete="tel" placeholder="+1 555 010 1234" error={err('phone')} {...register('phone')} />
        </div>
      </Group>

      <Group label="Shipping address">
        <div className="sm:col-span-2">
          <Input label="Address line 1" autoComplete="address-line1" placeholder="Street and number" error={err('line1')} {...register('line1')} />
        </div>
        <div className="sm:col-span-2">
          <Input label="Address line 2" hint="Apartment, suite or floor — optional" autoComplete="address-line2" error={err('line2')} {...register('line2')} />
        </div>
        <div className="sm:col-span-2">
          <Select label="Country" options={COUNTRIES} placeholder="Select a country" autoComplete="country" error={err('country')} {...register('country')} />
        </div>
        <div>
          <Input label="City" autoComplete="address-level2" error={err('city')} {...register('city')} />
        </div>
        <div className="grid grid-cols-2 gap-6">
          <Input label="State / region" autoComplete="address-level1" error={err('state')} {...register('state')} />
          <Input label="Postal code" autoComplete="postal-code" error={err('postalCode')} {...register('postalCode')} />
        </div>
      </Group>

      <Checkbox label="Save as my default delivery address" {...register('saveAddress')} />

      {formError && (
        <p className="text-[13px] leading-relaxed text-danger" role="alert">
          {formError}
        </p>
      )}

      <div className="space-y-4">
        <Button type="submit" size="lg" full loading={submitting} iconRight={<ArrowRight className="h-4 w-4" />}>
          {submitLabel}
        </Button>
        <p className="text-center text-[11px] uppercase tracking-[0.16em] text-ink-muted">White-glove delivery · 2–4 weeks · 15-year guarantee</p>
      </div>
    </form>
  );
}
