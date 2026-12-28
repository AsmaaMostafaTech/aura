import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Sparkles, MessageSquare, Ruler, Palette } from 'lucide-react';
import { assistantApi, productsApi } from '@/services';
import { Eyebrow, Reveal, Button, ImageSmart, ErrorState, Spinner } from '@/components/ui';
import { ProductCard } from '@/components/product/ProductCard';
import { MATERIALS } from '@shared/constants';
import { useState } from 'react';
import { AssistantBody } from '@/components/assistant/AssistantPanel';
import type { StyleKey } from '@shared/types';

export default function DesignIntelligencePage() {
  const { data: config, isLoading } = useQuery({ queryKey: ['assistant-config'], queryFn: assistantApi.config, staleTime: 60_000 });
  const [params] = useSearchParams();
  const productSlug = params.get('product');
  const { data: product } = useQuery({ queryKey: ['product', productSlug], queryFn: () => productsApi.detail(productSlug!), enabled: !!productSlug });
  return (
    <div className="bg-canvas pt-28">
      <section className="container-x grid gap-10 py-16 lg:grid-cols-12 lg:py-24">
        <Reveal className="lg:col-span-5">
          <Eyebrow>AURA Design Intelligence</Eyebrow>
          <h1 className="mt-4 text-display-lg text-balance text-ink">An interior designer in your pocket.</h1>
          <p className="mt-6 max-w-md text-[16px] leading-relaxed text-ink-muted">Describe the room you want — the mood, the palette, the budget — and AURA composes a coordinated set of real pieces from our collection, explains the materials and suggests alternatives that fit.</p>
          <ul className="mt-8 space-y-4 border-t border-line pt-6">
            {[
              [Palette, 'Style-matched recommendations', 'Every suggestion follows your chosen design language.'],
              [Sparkles, 'Coordinated collections', 'Pieces chosen to work together, not just together in a cart.'],
              [Ruler, 'Budget-aware alternatives', 'Ask for a lower price and get the closest piece in another material.'],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof Palette;
              return (
                <li key={t as string} className="flex gap-4">
                  <I className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.5} />
                  <div>
                    <div className="text-[15px] font-semibold text-ink">{t as string}</div>
                    <p className="text-[13px] leading-relaxed text-ink-muted">{d as string}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          {product && (
            <div className="mt-8 border border-line bg-surface p-4">
              <div className="eyebrow text-ink-muted">Asking about</div>
              <Link to={`/product/${product.slug}`} className="mt-1 flex items-center justify-between font-display text-[20px] text-ink hover:text-accent">
                {product.name} <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </div>
          )}
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-7">
          <div className="relative h-[640px] overflow-hidden border border-line bg-surface shadow-paper">
            {isLoading ? (
              <div className="flex h-full items-center justify-center">
                <Spinner />
              </div>
            ) : (
              <EmbeddedAssistant initialPrompt={product ? `Tell me about the ${product.name} and which pieces pair well with it.` : undefined} />
            )}
          </div>
        </Reveal>
      </section>

      <section className="bg-surface py-section">
        <div className="container-x">
          <Reveal>
            <Eyebrow>Materials library</Eyebrow>
            <h2 className="mt-4 text-display-md text-ink">Know what you're living with.</h2>
          </Reveal>
          <div className="mt-12 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
            {MATERIALS.map((m, i) => (
              <Reveal key={m.key} delay={(i % 3) * 0.06}>
                <div className="border-t border-line pt-5">
                  <div className="flex items-center gap-3">
                    <span className="h-6 w-6 rounded-full border border-line-strong" style={{ background: { boucle: '#E9E2D4', velvet: '#B89A7A', linen: '#D9CFBF', leather: '#7A5A3E', oak: '#C8A97E', walnut: '#5B4332', ash: '#E3D8C4', blackMetal: '#2A2A2A', brass: '#B08D57', ceramic: '#EFE8DC', marble: '#E9E4DC', glass: '#F6F1E8', wool: '#D8CDBB', rattan: '#C9B48A', paper: '#F2E9DA' }[m.key] }} />
                    <h3 className="font-display text-[24px] text-ink">{m.label}</h3>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">{m.description}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <StyleExplorer />
    </div>
  );
}

function EmbeddedAssistant({ initialPrompt }: { initialPrompt?: string }) {
  const [ready, setReady] = useState(false);
  if (!ready)
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-canvas">
          <MessageSquare className="h-5 w-5" strokeWidth={1.5} />
        </span>
        <h3 className="mt-5 font-display text-[26px]">Talk to AURA</h3>
        <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-ink-muted">{initialPrompt ?? 'Start a conversation about your room, a piece, or a material.'}</p>
        <Button className="mt-6" onClick={() => setReady(true)} icon={<Sparkles className="h-4 w-4" />}>
          Open the assistant
        </Button>
      </div>
    );
  return (
    <div className="flex h-full flex-col">
      <AssistantBody />
    </div>
  );
}

function StyleExplorer() {
  const [style, setStyle] = useState<StyleKey>('japandi');
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['products', 'explore', style], queryFn: () => productsApi.list({ style, pageSize: 8, sort: 'featured' }), staleTime: 60_000 });
  const styles: { key: StyleKey; label: string }[] = [
    { key: 'modern', label: 'Modern' },
    { key: 'scandinavian', label: 'Scandinavian' },
    { key: 'japandi', label: 'Japandi' },
    { key: 'midCentury', label: 'Mid-Century' },
    { key: 'minimalist', label: 'Minimalist' },
    { key: 'industrial', label: 'Industrial' },
    { key: 'bohemian', label: 'Bohemian' },
  ];
  return (
    <section className="container-x py-section">
      <Reveal>
        <Eyebrow>Explore by style</Eyebrow>
        <h2 className="mt-4 text-display-md text-ink">Seven languages of living.</h2>
      </Reveal>
      <div className="mt-8 flex flex-wrap gap-1.5">
        {styles.map((s) => (
          <button key={s.key} onClick={() => setStyle(s.key)} className={`border px-3.5 py-2 text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors ${style === s.key ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-muted hover:border-ink hover:text-ink'}`}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
        {isLoading ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton aspect-[4/5]" />) : error ? <ErrorState onRetry={() => refetch()} /> : (data?.items ?? []).map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
      </div>
      <div className="mt-12 flex justify-center">
        <Button to={`/shop?style=${style}`} variant="outline" iconRight={<ArrowRight className="h-4 w-4" />}>
          See everything in this style
        </Button>
      </div>
    </section>
  );
}
