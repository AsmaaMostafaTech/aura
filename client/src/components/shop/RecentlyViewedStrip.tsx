import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Eyebrow, Skeleton } from '@/components/ui';
import { ProductRow, useAddToCart } from '@/components/product/ProductCard';
import { useRecentlyViewed, useProductsByIds } from '@/hooks/useRecentlyViewed';
import { cn } from '@/lib/utils';

interface RecentlyViewedStripProps {
  /** The product currently on screen — never show it in its own history. */
  excludeId?: string;
  className?: string;
}

/** Slim horizontal strip of recently viewed pieces; renders nothing for visitors without history. */
export function RecentlyViewedStrip({ excludeId, className }: RecentlyViewedStripProps) {
  const { ids } = useRecentlyViewed();
  const wanted = useMemo(() => ids.filter((id) => id !== excludeId), [ids, excludeId]);
  const { items, isPending } = useProductsByIds(wanted);
  const navigate = useNavigate();
  const addToCart = useAddToCart();

  if (wanted.length === 0) return null;

  return (
    <section className={cn('border-t border-line bg-surface', className)} aria-label="Recently viewed">
      <div className="container-x py-12 lg:py-16">
        <div className="flex items-end justify-between gap-6">
          <div>
            <Eyebrow>Recently viewed</Eyebrow>
            <h2 className="mt-3 text-[28px] leading-none text-ink lg:text-[34px]">Pick up where you left off</h2>
          </div>
          <Link to="/shop" className="link-underline hidden items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted transition-colors hover:text-ink sm:inline-flex">
            Browse everything <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
        </div>

        {isPending ? (
          <div className="mt-8 flex gap-6 overflow-hidden">
            {wanted.slice(0, 4).map((id) => (
              <div key={id} className="flex w-72 shrink-0 gap-4">
                <Skeleton className="h-24 w-20" />
                <div className="flex-1 space-y-2 py-1">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          items.length > 0 && (
            <div className="no-scrollbar -mx-5 mt-6 flex snap-x overflow-x-auto px-5 sm:mx-0 sm:px-0" data-lenis-prevent>
              {items.map((p) => (
                <div key={p.id} className="w-72 shrink-0 snap-start border-r border-line pr-6 last:border-r-0">
                  <ProductRow product={p} onOpen={() => navigate(`/product/${p.slug}`)} onAdd={() => addToCart(p, 1, [])} className="[&>button:first-child]:h-28 [&>button:first-child]:w-24" />
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </section>
  );
}
