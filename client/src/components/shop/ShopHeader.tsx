import type { ReactNode } from 'react';
import { Eyebrow, Skeleton } from '@/components/ui';

interface ShopHeaderProps {
  eyebrow: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  count: number | undefined;
  loading: boolean;
  className?: string;
}

/** Editorial page header: eyebrow, serif headline, a line of context and the result count as a figure. */
export function ShopHeader({ eyebrow, title, description, count, loading, className }: ShopHeaderProps) {
  return (
    <section className={className}>
      <div className="container-x flex flex-col gap-8 pb-10 pt-10 lg:flex-row lg:items-end lg:justify-between lg:pb-14 lg:pt-16">
        <div className="max-w-3xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="mt-5 text-balance text-display-lg leading-[0.95] tracking-[-0.02em] font-light text-ink">{title}</h1>
          {description && <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-ink-muted md:text-[16px]">{description}</p>}
        </div>
        <div className="shrink-0 lg:pb-2 lg:text-right" aria-live="polite">
          {loading ? (
            <Skeleton className="h-12 w-28" />
          ) : (
            typeof count === 'number' && (
              <>
                <div className="font-display text-[44px] leading-none text-ink tabular lg:text-[56px]">{count.toLocaleString('en-US')}</div>
                <div className="eyebrow mt-2 text-ink-muted">{count === 1 ? 'piece' : 'pieces'}</div>
              </>
            )
          )}
        </div>
      </div>
    </section>
  );
}
