import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Check, Pencil, Ruler, Trash2, X } from 'lucide-react';
import { ROOMS } from '@shared/constants';
import type { RoomDesignSummary } from '@shared/types';
import { designsApi } from '@/services';
import { formatPrice, formatDate, cn } from '@/lib/utils';
import { Button, ConfirmDialog, EmptyState, ErrorState, ImageSmart, Skeleton } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';

export function SavedDesignsList() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['designs'], queryFn: designsApi.list });
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [deleting, setDeleting] = useState<RoomDesignSummary | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['designs'] });

  const rename = useMutation({
    // PUT expects the full design body, so fetch the current document and only change the name.
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const full = await designsApi.get(id);
      return designsApi.update(id, { name, roomType: full.roomType, templateKey: full.templateKey, room: full.room, items: full.items });
    },
    onSuccess: (_d, { name }) => {
      setRenaming(null);
      toast({ title: 'Design renamed', description: name, kind: 'success' });
      void invalidate();
    },
    onError: (err) => toast({ title: 'Could not rename design', description: err instanceof Error ? err.message : undefined, kind: 'error' }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => designsApi.remove(id),
    onSuccess: () => {
      setDeleting(null);
      toast({ title: 'Design deleted', kind: 'success' });
      void invalidate();
    },
    onError: (err) => toast({ title: 'Could not delete design', description: err instanceof Error ? err.message : undefined, kind: 'error' }),
  });

  const startRename = (d: RoomDesignSummary) => {
    setDraft(d.name);
    setRenaming(d.id);
  };
  const submitRename = () => {
    if (!renaming) return;
    const name = draft.trim();
    if (name.length < 2) {
      toast({ title: 'Give the design a name', kind: 'error' });
      return;
    }
    rename.mutate({ id: renaming, name });
  };

  if (isLoading)
    return (
      <div className="grid gap-6 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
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
  if (error) return <ErrorState message={error instanceof Error ? error.message : 'Could not load your designs'} onRetry={() => refetch()} />;
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon={<Ruler className="h-6 w-6" strokeWidth={1.25} />}
        title="No saved rooms yet"
        description="Sketch a floor plan, place pieces from the collection and save it here to revisit or order from later."
        action={<Button to="/planner" iconRight={<ArrowUpRight className="h-4 w-4" />}>Open the room planner</Button>}
        className="border border-line"
      />
    );

  return (
    <>
      <ul className="grid gap-8 sm:grid-cols-2">
        {data.map((d) => {
          const room = ROOMS.find((r) => r.key === d.roomType)?.label ?? 'Room';
          const isRenaming = renaming === d.id;
          return (
            <li key={d.id} className="group">
              <Link to={`/planner?design=${d.id}`} className="relative block aspect-[4/3] overflow-hidden bg-surface-2" data-cursor="view" data-cursor-label="Open">
                {d.thumbnail ? <ImageSmart src={d.thumbnail} alt={d.name} className="h-full w-full" sizes="(max-width: 640px) 100vw, 50vw" imgClassName="transition-transform duration-[1200ms] ease-out-expo group-hover:scale-[1.04]" /> : <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-ink-muted"><Ruler className="h-8 w-8" strokeWidth={1} /><span className="eyebrow">Floor plan</span></div>}
              </Link>
              <div className="mt-4 flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  {isRenaming ? (
                    <form onSubmit={(e) => { e.preventDefault(); submitRename(); }} className="flex items-center gap-2">
                      <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setRenaming(null)} aria-label="Design name" className="h-10 flex-1 border-b border-ink bg-transparent text-[18px] text-ink outline-none" />
                      <button type="submit" aria-label="Save name" className="flex h-10 w-10 items-center justify-center text-success hover:bg-ink/5"><Check className="h-4 w-4" strokeWidth={1.5} /></button>
                      <button type="button" onClick={() => setRenaming(null)} aria-label="Cancel rename" className="flex h-10 w-10 items-center justify-center text-ink-muted hover:bg-ink/5"><X className="h-4 w-4" strokeWidth={1.5} /></button>
                    </form>
                  ) : (
                    <>
                      <Link to={`/planner?design=${d.id}`} className="block truncate font-display text-[22px] leading-tight text-ink transition-colors hover:text-accent">
                        {d.name}
                      </Link>
                      <p className="mt-1 text-[12px] uppercase tracking-[0.14em] text-ink-muted">
                        {room} · {d.itemCount} piece{d.itemCount === 1 ? '' : 's'} · updated {formatDate(d.updatedAt, 'short')}
                      </p>
                    </>
                  )}
                </div>
                <span className="shrink-0 font-semibold tabular">{formatPrice(d.estimatedTotal)}</span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-line pt-4">
                <Link to={`/planner?design=${d.id}`} className="link-underline flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">
                  Open in planner <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
                <button onClick={() => startRename(d)} disabled={rename.isPending} className={cn('flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted transition-colors hover:text-ink', rename.isPending && 'opacity-40')}>
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} /> Rename
                </button>
                <button onClick={() => setDeleting(d)} className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted transition-colors hover:text-danger">
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this design?"
        description={deleting ? `“${deleting.name}” and its ${deleting.itemCount} placed pieces will be removed permanently.` : undefined}
        confirmLabel="Delete design"
        danger
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
