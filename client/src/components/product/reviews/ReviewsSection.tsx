import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PenLine } from 'lucide-react';
import { productsApi } from '@/services';
import { Button, EmptyState, ErrorState, Eyebrow, Pagination, Segmented, Skeleton } from '@/components/ui';
import { ReviewCard, ReviewCardSkeleton } from './ReviewCard';
import { ReviewSummaryBars } from './ReviewSummaryBars';
import { WriteReviewModal } from './WriteReviewModal';

type ReviewSort = 'newest' | 'highest';
const PAGE_SIZE = 6;

interface ReviewsSectionProps {
  productId: string;
  productSlug: string;
  productName: string;
  authStatus: 'loading' | 'authed' | 'anon';
}

/** `#reviews` — summary card, sort control, paginated reviews and the write-a-review flow. */
export function ReviewsSection({ productId, productSlug, productName, authStatus }: ReviewsSectionProps) {
  const [sort, setSort] = useState<ReviewSort>('newest');
  const [page, setPage] = useState(1);
  const [writing, setWriting] = useState(false);

  const reviews = useQuery({
    queryKey: ['reviews', productId, { page, pageSize: PAGE_SIZE, sort }],
    queryFn: () => productsApi.reviews(productId, page, PAGE_SIZE, sort),
    staleTime: 60_000,
  });
  const summary = reviews.data?.summary;
  const total = summary?.count ?? reviews.data?.total ?? 0;

  return (
    <section id="reviews" className="scroll-mt-28 border-t border-line bg-surface py-section">
      <div className="container-x grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-4">
          <Eyebrow>Reviews</Eyebrow>
          <h2 className="mt-4 text-display-md text-ink">What owners say</h2>
          {summary ? (
            <ReviewSummaryBars summary={summary} className="mt-10" />
          ) : (
            <div className="mt-10 space-y-3">
              <Skeleton className="h-16 w-40" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          )}
          <Button variant="outline" className="mt-10" icon={<PenLine className="h-4 w-4" strokeWidth={1.5} />} onClick={() => setWriting(true)}>
            Write a review
          </Button>
        </div>

        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <span className="eyebrow text-ink-muted tabular">
              {total} {total === 1 ? 'review' : 'reviews'}
            </span>
            <Segmented<ReviewSort>
              size="sm"
              options={[
                { value: 'newest', label: 'Most recent' },
                { value: 'highest', label: 'Top rated' },
              ]}
              value={sort}
              onChange={(s) => {
                setSort(s);
                setPage(1);
              }}
            />
          </div>

          {reviews.isLoading ? (
            <div>
              {Array.from({ length: 3 }).map((_, i) => (
                <ReviewCardSkeleton key={i} />
              ))}
            </div>
          ) : reviews.error ? (
            <ErrorState message={reviews.error instanceof Error ? reviews.error.message : 'Reviews unavailable'} onRetry={() => reviews.refetch()} />
          ) : !reviews.data || reviews.data.items.length === 0 ? (
            <EmptyState
              title="No reviews yet"
              description="Be the first to share how this piece lives in your home."
              action={
                <Button variant="outline" onClick={() => setWriting(true)}>
                  Write a review
                </Button>
              }
            />
          ) : (
            <>
              <div>
                {reviews.data.items.map((r) => (
                  <ReviewCard key={r.id} review={r} />
                ))}
              </div>
              <Pagination className="mt-10" page={reviews.data.page} totalPages={reviews.data.totalPages} onChange={setPage} />
            </>
          )}
        </div>
      </div>

      <WriteReviewModal open={writing} onClose={() => setWriting(false)} productId={productId} productSlug={productSlug} productName={productName} authStatus={authStatus} />
    </section>
  );
}
