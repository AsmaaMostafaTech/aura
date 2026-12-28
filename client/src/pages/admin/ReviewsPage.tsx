import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Search, X } from 'lucide-react';
import type { AdminReviewRow, ReviewStatus } from '@shared/types';
import { cn, formatDate } from '@/lib/utils';
import { Badge, Button, ErrorState, RatingStars, Skeleton, useToast } from '@/components/ui';
import { useDebounce } from '@/hooks';
import { adminApi } from '@/services';
import { errorMessage } from '@/components/admin/lib';
import { useUrlState } from '@/components/admin/useUrlState';
import { AdminPageHeader, FilterChips } from './AdminPageHeader';

const PAGE_SIZE = 20;
const TABS: { value: ReviewStatus; label: string }[] = [{ value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }];

export default function ReviewsPage() {
  const { get, getNumber, update } = useUrlState();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const status = (['pending', 'approved', 'rejected'] as ReviewStatus[]).includes(get('status') as ReviewStatus) ? (get('status') as ReviewStatus) : 'pending';
  const q = get('q'); const page = getNumber('page', 1);
  const [term, setTerm] = useState(q);
  const debounced = useDebounce(term, 300);

  useEffect(() => { setTerm(q); }, [q]);
  useEffect(() => { if (debounced !== q) update({ q: debounced || null, page: null }, { replace: true }); }, [debounced, q, update]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isLoading, error, refetch, isFetching } = useQuery({ queryKey: ['admin', 'reviews', { status, q, page, pageSize: PAGE_SIZE }], queryFn: () => adminApi.reviews({ status, q: q || undefined, page, pageSize: PAGE_SIZE }) });
  const pending = useQuery({ queryKey: ['admin', 'reviews', 'pending-count'], queryFn: () => adminApi.reviews({ status: 'pending', pageSize: 1 }), select: (r) => r.total });

  const moderate = useMutation({
    mutationFn: ({ id, next }: { id: string; next: 'approved' | 'rejected' }) => adminApi.moderateReview(id, next),
    onSuccess: (r) => { toast({ title: r.status === 'approved' ? 'Review approved' : 'Review rejected', description: r.title || r.product.name, kind: 'success' }); void queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] }); void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] }); },
    onError: (err) => toast({ title: 'Review not updated', description: errorMessage(err), kind: 'error' }),
  });

  return (
    <div className="space-y-8">
      <AdminPageHeader eyebrow="Commerce" title="Reviews" description="Moderate customer reviews before they appear on product pages. Approving recomputes the product rating." actions={
        <form onSubmit={(e) => { e.preventDefault(); update({ q: term || null, page: null }); }} role="search" className="relative">
          <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search product, customer, title" aria-label="Search reviews" className="h-12 w-72 max-w-full border-b border-line-strong bg-transparent pl-7 pr-4 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink" />
        </form>
      }>
        <FilterChips<ReviewStatus> label="Moderation queue" value={status} onChange={(v) => update({ status: v === 'pending' ? null : v, page: null })} options={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === 'pending' ? pending.data : undefined }))} />
      </AdminPageHeader>

      {isLoading ? <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full" />)}</div> : error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} className="border-t border-line" />
      ) : !data || data.items.length === 0 ? (
        <div className="border-t border-line py-20 text-center"><h3 className="font-display text-[24px] text-ink">{q ? 'No reviews match' : status === 'pending' ? 'Queue is clear' : `No ${status} reviews`}</h3><p className="mt-2 text-[13px] text-ink-muted">{q ? 'Try another search.' : status === 'pending' ? 'Every review has been moderated.' : 'Reviews you moderate appear here.'}</p>{q && <Button variant="outline" size="sm" className="mt-6" onClick={() => { setTerm(''); update({ q: null, page: null }); }}>Clear search</Button>}</div>
      ) : (
        <>
          <ul className={cn('divide-y divide-line border-t border-line transition-opacity', isFetching && 'opacity-60')}>
            {data.items.map((r) => (
              <li key={r.id} className="grid grid-cols-1 gap-4 py-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)_auto]">
                <div>
                  <p className="eyebrow text-ink-muted">{r.product.name}</p>
                  <div className="mt-2 flex items-center gap-2"><RatingStars value={r.rating} size={13} /><span className="text-[12px] text-ink-muted tabular">{r.rating}/5</span></div>
                  <p className="mt-2 text-[13px] text-ink-soft">{r.user.name}{r.verifiedPurchase && <Badge tone="success" className="ml-2">Verified purchase</Badge>}</p>
                  <p className="text-[12px] text-ink-muted tabular">{formatDate(r.createdAt, 'short')}</p>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{r.title || <span className="italic text-ink-muted">No title</span>}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{r.body || <span className="italic text-ink-muted">No written review.</span>}</p>
                </div>
                <div className="flex items-start gap-2 md:justify-end">
                  {r.status !== 'approved' && <Button size="sm" variant="outline" loading={moderate.isPending && moderate.variables?.id === r.id && moderate.variables.next === 'approved'} icon={<Check className="h-3.5 w-3.5" strokeWidth={1.5} />} onClick={() => moderate.mutate({ id: r.id, next: 'approved' })}>Approve</Button>}
                  {r.status !== 'rejected' && <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/10" loading={moderate.isPending && moderate.variables?.id === r.id && moderate.variables.next === 'rejected'} icon={<X className="h-3.5 w-3.5" strokeWidth={1.5} />} onClick={() => moderate.mutate({ id: r.id, next: 'rejected' })}>Reject</Button>}
                </div>
              </li>
            ))}
          </ul>
          {data.totalPages > 1 && (
            <nav className="flex items-center justify-between text-[12px] text-ink-muted" aria-label="Pagination">
              <span className="tabular">Page {page} of {data.totalPages} · {data.total} reviews</span>
              <span className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => update({ page: page - 1 === 1 ? null : page - 1 })}>Previous</Button><Button variant="outline" size="sm" disabled={page >= data.totalPages} onClick={() => update({ page: page + 1 })}>Next</Button></span>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
