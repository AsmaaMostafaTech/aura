import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { LogIn, PenLine } from 'lucide-react';
import { ApiError, productsApi } from '@/services';
import { Button, Input, Modal, RatingStars, Textarea, useToast } from '@/components/ui';

const schema = z.object({
  rating: z.number({ message: 'Choose a rating' }).min(1, 'Choose a rating').max(5, 'Choose a rating'),
  title: z.string().trim().min(3, 'Give your review a short title').max(120, 'Keep the title under 120 characters'),
  body: z.string().trim().min(20, 'Tell us a little more — at least 20 characters').max(2000, 'Keep your review under 2,000 characters'),
});

export type ReviewFormValues = z.input<typeof schema>;

interface WriteReviewModalProps {
  open: boolean;
  onClose: () => void;
  productId: string;
  productSlug: string;
  productName: string;
  authStatus: 'loading' | 'authed' | 'anon';
}

/** Review form with star rating, zod validation and server field errors mapped onto inputs. */
export function WriteReviewModal({ open, onClose, productId, productSlug, productName, authStatus }: WriteReviewModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { rating: 0, title: '', body: '' },
  });
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  const mutation = useMutation({
    mutationFn: (values: ReviewFormValues) => productsApi.addReview(productId, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviews', productId] });
      toast({ title: 'Thank you — your review is being moderated', description: 'It will appear on the page once our studio has approved it.', kind: 'success' });
      reset();
      onClose();
    },
    onError: (err) => {
      const details = err instanceof ApiError ? err.details : undefined;
      if (details && Object.keys(details).length > 0) {
        for (const key of Object.keys(details)) {
          if (key === 'rating' || key === 'title' || key === 'body') setError(key, { message: details[key] });
          else setError('root', { message: details[key] });
        }
      } else {
        setError('root', { message: err instanceof Error ? err.message : 'Something went wrong — please try again.' });
      }
    },
  });

  if (authStatus === 'anon') {
    return (
      <Modal open={open} onClose={onClose} title="Sign in to write a review" description="Reviews are tied to your AURA account so we can verify purchases." size="sm">
        <div className="flex flex-col items-start gap-6 py-2">
          <p className="text-[14px] leading-relaxed text-ink-muted">You will be brought straight back to {productName} after signing in.</p>
          <Link
            to="/login"
            state={{ from: `/product/${productSlug}` }}
            className="inline-flex h-12 items-center gap-2 bg-ink px-7 text-[14px] font-semibold uppercase tracking-[0.14em] text-canvas transition-colors hover:bg-espresso dark:hover:bg-ivory dark:hover:text-espresso"
          >
            <LogIn className="h-4 w-4" strokeWidth={1.5} /> Sign in
          </Link>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Write a review"
      description={productName}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit((v) => mutation.mutate(v))} loading={isSubmitting} icon={<PenLine className="h-4 w-4" strokeWidth={1.5} />}>
            Submit review
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-7" noValidate>
        <div>
          <span className="eyebrow text-ink-muted">Your rating</span>
          <div className="mt-3">
            <Controller
              control={control}
              name="rating"
              render={({ field }) => (
                <RatingStars
                  value={field.value}
                  onChange={field.onChange}
                  size={26}
                  className={errors.rating ? 'rounded-sm outline-1.5 outline-danger' : undefined}
                />
              )}
            />
          </div>
          {errors.rating && (
            <p className="mt-2 text-[12px] text-danger" role="alert">
              {errors.rating.message}
            </p>
          )}
        </div>
        <Input {...register('title')} label="Title" placeholder="Sum it up in a line" error={errors.title?.message} />
        <Textarea {...register('body')} label="Your review" placeholder="How does it live in your home? Quality, comfort, colour — what should others know?" error={errors.body?.message} />
        {errors.root && (
          <p className="text-[13px] text-danger" role="alert">
            {errors.root.message}
          </p>
        )}
      </form>
    </Modal>
  );
}
