import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Package } from 'lucide-react';
import { checkoutApi } from '@/services';
import { formatDate, formatPrice, mediaUrl } from '@/lib/utils';
import { Button, EmptyState, ErrorState, ImageSmart, Skeleton, StatusBadge } from '@/components/ui';

export function OrdersList() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['orders'], queryFn: checkoutApi.orders });

  if (isLoading)
    return (
      <div className="divide-y divide-line border-y border-line">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-6 py-6">
            <Skeleton className="h-16 w-16" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>
    );
  if (error) return <ErrorState message={error instanceof Error ? error.message : 'Could not load your orders'} onRetry={() => refetch()} />;
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon={<Package className="h-6 w-6" strokeWidth={1.25} />}
        title="No orders yet"
        description="When you bring a piece home, you will be able to follow it from the workshop to your door here."
        action={<Button to="/shop" iconRight={<ArrowUpRight className="h-4 w-4" />}>Explore the collection</Button>}
        className="border border-line"
      />
    );

  return (
    <ul className="divide-y divide-line border-y border-line">
      {data.map((o) => {
        const thumbs = o.items.slice(0, 3);
        const extra = o.items.length - thumbs.length;
        return (
          <li key={o.id}>
            <Link to={`/account/orders/${o.id}`} className="group grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-4 px-2 py-6 transition-colors hover:bg-surface-2/50 md:grid-cols-[auto_1fr_auto_auto_auto] md:gap-x-8">
              <div className="flex -space-x-3">
                {thumbs.map((it) => (
                  <div key={it.id} className="h-16 w-14 overflow-hidden border border-line bg-surface-2">
                    {it.imageUrl ? <ImageSmart src={mediaUrl(it.imageUrl)} alt={it.name} className="h-full w-full" sizes="56px" /> : <div className="h-full w-full" />}
                  </div>
                ))}
                {extra > 0 && <div className="flex h-16 w-14 items-center justify-center border border-line bg-surface-2 text-[11px] text-ink-muted tabular">+{extra}</div>}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <span className="font-display text-[20px] leading-tight text-ink group-hover:text-accent">Order {o.number}</span>
                  <StatusBadge status={o.status} />
                </div>
                <p className="mt-1 text-[13px] text-ink-muted">
                  {formatDate(o.placedAt, 'short')} · {o.items.length} item{o.items.length === 1 ? '' : 's'}
                  {o.coupon ? ` · ${o.coupon.code}` : ''}
                </p>
              </div>
              <span className="font-semibold tabular">{formatPrice(o.total)}</span>
              <span className="link-underline text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">View</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
