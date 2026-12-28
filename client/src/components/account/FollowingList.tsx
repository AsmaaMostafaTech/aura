import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Heart } from 'lucide-react';
import { catalogApi } from '@/services';
import { mediaUrl } from '@/lib/utils';
import { Button, EmptyState, ErrorState, ImageSmart, Skeleton } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';

/** Collections the user follows. Follow state is server-side; `follow` toggles, so unfollow = toggle off. */
export function FollowingList() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['collections'], queryFn: () => catalogApi.collections(), staleTime: 60_000 });
  const following = (data ?? []).filter((c) => c.isFollowing);

  const unfollow = useMutation({
    mutationFn: (id: string) => catalogApi.follow(id),
    onSuccess: (_res, id) => {
      const name = data?.find((c) => c.id === id)?.name;
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
      toast({ title: 'Unfollowed', description: name ? `You will no longer see updates from ${name}.` : undefined, kind: 'info' });
    },
    onError: (err) => toast({ title: 'Could not update', description: err instanceof Error ? err.message : undefined, kind: 'error' }),
  });

  if (isLoading)
    return (
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i}>
            <Skeleton className="aspect-[4/3]" />
            <div className="mt-4 space-y-3">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    );
  if (error) return <ErrorState message={error instanceof Error ? error.message : 'Could not load your collections'} onRetry={() => refetch()} />;
  if (following.length === 0)
    return (
      <EmptyState
        icon={<Heart className="h-6 w-6" strokeWidth={1.25} />}
        title="Not following anything yet"
        description="Follow a collection to keep its new pieces and edits close at hand."
        action={<Button to="/shop" iconRight={<ArrowUpRight className="h-4 w-4" />}>Browse collections</Button>}
        className="border border-line"
      />
    );

  return (
    <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {following.map((c) => (
        <li key={c.id} className="group">
          <Link to={`/shop?collection=${c.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-surface-2" data-cursor="view" data-cursor-label="Explore">
            {c.imageUrl ? <ImageSmart src={mediaUrl(c.imageUrl)} alt={c.name} className="h-full w-full" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" imgClassName="transition-transform duration-[1200ms] ease-out-expo group-hover:scale-[1.04]" /> : <div className="h-full w-full" />}
          </Link>
          <div className="mt-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Link to={`/shop?collection=${c.slug}`} className="block truncate font-display text-[22px] leading-tight text-ink transition-colors hover:text-accent">
                {c.name}
              </Link>
              <p className="mt-1 truncate text-[13px] text-ink-muted">{c.tagline}</p>
              <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-ink-muted">{c.productCount ?? 0} pieces</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
            <Link to={`/shop?collection=${c.slug}`} className="link-underline flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">
              Shop collection <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
            <button onClick={() => unfollow.mutate(c.id)} disabled={unfollow.isPending} className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted transition-colors hover:text-danger disabled:opacity-40">
              Unfollow
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
