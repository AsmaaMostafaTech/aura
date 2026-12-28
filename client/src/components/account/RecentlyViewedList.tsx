import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { productsApi } from '@/services';
import { formatDate } from '@/lib/utils';
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { ProductRow, useAddToCart } from '@/components/product/ProductCard';

export function RecentlyViewedList() {
  const navigate = useNavigate();
  const addToCart = useAddToCart();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['recently-viewed'], queryFn: () => productsApi.recentlyViewed() });

  if (isLoading)
    return (
      <div className="divide-y divide-line border-y border-line">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex gap-4 py-4">
            <Skeleton className="h-24 w-20" />
            <div className="flex-1 space-y-3 py-1">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          </div>
        ))}
      </div>
    );
  if (error) return <ErrorState message={error instanceof Error ? error.message : 'Could not load your history'} onRetry={() => refetch()} />;
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon={<Clock className="h-6 w-6" strokeWidth={1.25} />}
        title="Nothing viewed recently"
        description="Pieces you look at will appear here so you can come back to them."
        action={<Button to="/shop">Explore the collection</Button>}
        className="border border-line"
      />
    );

  return (
    <ul className="divide-y divide-line border-y border-line">
      {data.map((r) => (
        <li key={r.productId}>
          <ProductRow
            product={r.product}
            onOpen={() => navigate(`/product/${r.product.slug}`)}
            onAdd={() => {
              if (r.product.stock <= 0) return;
              addToCart(r.product, 1, []);
            }}
          >
            <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-ink-faint">Viewed {formatDate(r.viewedAt, 'short')}</p>
          </ProductRow>
        </li>
      ))}
    </ul>
  );
}
