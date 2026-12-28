import type { Review } from '@shared/types';
import { BadgeCheck } from 'lucide-react';
import { Badge, RatingStars, Skeleton } from '@/components/ui';
import { formatDate, initials } from '@/lib/utils';

export function ReviewCard({ review }: { review: Review }) {
  return (
    <article className="border-t border-line py-7 first:border-t-0 first:pt-0">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-[11px] font-semibold tracking-[0.08em] text-ink">{initials(review.user.name)}</span>
          <div>
            <div className="text-[14px] font-semibold text-ink">{review.user.name}</div>
            <div className="text-[12px] text-ink-muted">{formatDate(review.createdAt)}</div>
          </div>
        </div>
        <RatingStars value={review.rating} size={12} />
      </header>
      <h4 className="mt-4 text-[19px] leading-tight text-ink">{review.title}</h4>
      <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-ink-soft">{review.body}</p>
      {review.verifiedPurchase && (
        <Badge tone="success" className="mt-4">
          <BadgeCheck className="h-3 w-3" strokeWidth={1.5} /> Verified purchase
        </Badge>
      )}
    </article>
  );
}

export function ReviewCardSkeleton() {
  return (
    <div className="border-t border-line py-7 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <Skeleton className="mt-5 h-5 w-2/3" />
      <Skeleton className="mt-3 h-3 w-full" />
      <Skeleton className="mt-2 h-3 w-5/6" />
    </div>
  );
}
