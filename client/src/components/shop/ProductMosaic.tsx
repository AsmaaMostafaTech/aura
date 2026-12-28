import type { ReactNode } from 'react';
import type { ProductSummary } from '@shared/types';
import { SearchX } from 'lucide-react';
import { Button, EmptyState, ErrorState } from '@/components/ui';
import { ProductCard, ProductCardSkeleton } from '@/components/product/ProductCard';
import { cn } from '@/lib/utils';

interface ProductMosaicProps {
  items: ProductSummary[];
  /** First load for this key — no previous data to show. */
  loading: boolean;
  /** Showing the previous page while the next one fetches. */
  refreshing: boolean;
  error: Error | null;
  onRetry: () => void;
  hasFilters: boolean;
  onClearFilters: () => void;
  skeletonCount?: number;
  className?: string;
}

export const MOSAIC_GRID = 'grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-16 lg:pb-10';

/** Every other column sits lower on desktop for the offset editorial rhythm. */
export function MosaicCell({ index, children, className }: { index: number; children: ReactNode; className?: string }) {
  return <div className={cn(index % 2 === 1 && 'lg:translate-y-10', className)}>{children}</div>;
}

/** Offset product grid with loading, error and empty states. */
export function ProductMosaic({ items, loading, refreshing, error, onRetry, hasFilters, onClearFilters, skeletonCount = 8, className }: ProductMosaicProps) {
  if (loading) {
    return (
      <div className={cn(MOSAIC_GRID, className)} aria-busy aria-label="Loading products">
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <MosaicCell key={i} index={i}>
            <ProductCardSkeleton />
          </MosaicCell>
        ))}
      </div>
    );
  }
  if (error) {
    return <ErrorState message={error.message || 'We could not load the collection'} onRetry={onRetry} className={className} />;
  }
  if (items.length === 0) {
    return (
      <EmptyState
        className={className}
        icon={<SearchX className="h-6 w-6" strokeWidth={1.25} />}
        title={hasFilters ? 'No pieces match those filters' : 'Nothing here yet'}
        description={hasFilters ? 'Try widening the price range or removing a filter — or start again from the full collection.' : 'New pieces are being added to this edit soon. In the meantime, browse the full collection.'}
        action={hasFilters ? <Button variant="outline" onClick={onClearFilters}>Clear filters</Button> : undefined}
      />
    );
  }
  return (
    <div className={cn(MOSAIC_GRID, 'transition-opacity duration-500 ease-out-expo', refreshing && 'opacity-60', className)} aria-busy={refreshing}>
      {items.map((p, i) => (
        <MosaicCell key={p.id} index={i}>
          <ProductCard product={p} index={i} priority={i < 4} />
        </MosaicCell>
      ))}
    </div>
  );
}
