import type { Collection } from '@shared/types';
import { Badge, ImageSmart } from '@/components/ui';
import { mediaUrl } from '@/lib/utils';

interface CollectionHeroProps {
  collection: Collection;
  /** Live result count for the current filters; falls back to the collection's own count. */
  count?: number;
}

/** Full-bleed 21:9 editorial hero for `/collections/:slug`, sitting directly above the grid. */
export function CollectionHero({ collection, count }: CollectionHeroProps) {
  const pieces = count ?? collection.productCount ?? 0;
  return (
    <section className="relative overflow-hidden bg-surface-2" aria-labelledby="collection-hero-title">
      <div className="aspect-[16/9] w-full md:aspect-[21/9]">
        {collection.imageUrl && <ImageSmart src={mediaUrl(collection.imageUrl)} alt={collection.name} sizes="100vw" priority className="h-full w-full" imgClassName="transition-transform duration-[1600ms] ease-out-expo hover:scale-[1.03]" />}
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/75 via-espresso/15 to-espresso/25" />
      <div className="absolute inset-0 flex flex-col justify-end p-6 lg:p-14">
        <div className="max-w-2xl text-ivory">
          <div className="eyebrow text-ivory/75">The Collection</div>
          <h1 id="collection-hero-title" className="mt-4 text-[40px] leading-none lg:text-[64px]">
            {collection.name}
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ivory/85 lg:text-[17px]">{collection.tagline}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Badge tone="light" className="tabular">
              {pieces.toLocaleString('en-US')} {pieces === 1 ? 'piece' : 'pieces'}
            </Badge>
            {collection.description && <span className="max-w-md text-[13px] leading-relaxed text-ivory/75">{collection.description}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}
