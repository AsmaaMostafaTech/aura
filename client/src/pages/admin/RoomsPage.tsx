import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import type { RoomScene } from '@shared/types';
import { formatPrice } from '@/lib/utils';
import { Button, ConfirmDialog, ErrorState, Skeleton, useToast } from '@/components/ui';
import { adminApi } from '@/services';
import { errorMessage } from '@/components/admin/lib';
import { AdminPageHeader } from './AdminPageHeader';

export default function RoomsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [pendingDelete, setPendingDelete] = useState<RoomScene | null>(null);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'rooms'], queryFn: adminApi.rooms });
  const remove = useMutation({
    mutationFn: (r: RoomScene) => adminApi.deleteRoom(r.id),
    onSuccess: (_, r) => { toast({ title: 'Room deleted', description: r.name, kind: 'success' }); void queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] }); },
    onError: (err) => toast({ title: 'Room not deleted', description: errorMessage(err), kind: 'error' }),
    onSettled: () => setPendingDelete(null),
  });
  const rooms = [...(data ?? [])].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="space-y-8">
      <AdminPageHeader eyebrow="Catalogue" title="Rooms" description="Curated scenes for the immersive explorer. Each item can link to a product so visitors can shop the room." actions={<Button to="/admin/rooms/new" icon={<Plus className="h-4 w-4" strokeWidth={1.5} />}>New room</Button>} />
      {isLoading ? <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 w-full" />)}</div> : error ? <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} className="border-t border-line" /> : rooms.length === 0 ? (
        <div className="border-t border-line py-20 text-center"><h3 className="font-display text-[24px] text-ink">No rooms yet</h3><p className="mt-2 text-[13px] text-ink-muted">Compose a living room, bedroom or office to show the collection in context.</p><Button className="mt-6" size="sm" to="/admin/rooms/new">New room</Button></div>
      ) : (
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((r) => (
            <li key={r.id} className="group flex flex-col border border-line bg-surface transition-colors hover:border-line-strong">
              <div className="relative aspect-[16/9] overflow-hidden" style={{ background: r.palette.wall }}>
                <div className="absolute inset-x-0 bottom-0 h-[36%]" style={{ background: r.palette.floor }} />
                <div className="absolute left-[14%] top-[20%] h-[44%] w-[48%]" style={{ background: r.palette.wallAccent }} />
                <div className="absolute inset-x-[28%] bottom-[16%] h-[12%]" style={{ background: r.palette.rug }} />
                <div className="absolute inset-x-0 bottom-[36%] h-[2px]" style={{ background: r.palette.trim }} />
                <span className="absolute left-3 top-3 eyebrow bg-surface/90 px-2 py-1 text-ink-muted">Order {r.displayOrder}</span>
                {r.items.filter((i) => i.featured).length > 0 && <span className="absolute right-3 top-3 eyebrow bg-surface/90 px-2 py-1 text-accent">{r.items.filter((i) => i.featured).length} featured</span>}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-display text-[24px] leading-tight text-ink">{r.name}</h3>
                <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-muted">{r.tagline || r.description}</p>
                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-[12px]">
                  <div><dt className="eyebrow text-ink-muted">Slug</dt><dd className="truncate font-mono text-ink-soft">{r.slug}</dd></div>
                  <div><dt className="eyebrow text-ink-muted">Items</dt><dd className="tabular text-ink-soft">{r.items.length}</dd></div>
                  <div><dt className="eyebrow text-ink-muted">Value</dt><dd className="tabular text-ink-soft">{formatPrice(r.totalValue)}</dd></div>
                </dl>
                <div className="mt-4 flex items-center gap-1 border-t border-line pt-3">
                  <Button size="sm" variant="outline" to={`/admin/rooms/${r.id}/edit`} icon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />}>Edit</Button>
                  <a href={`/rooms/${r.slug}`} target="_blank" rel="noreferrer" className="ml-auto inline-flex h-9 items-center gap-1.5 px-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-muted transition-colors hover:text-ink">View <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} /></a>
                  <button type="button" onClick={() => setPendingDelete(r)} className="flex h-9 w-9 items-center justify-center text-ink-muted transition-colors hover:bg-danger/10 hover:text-danger" aria-label={`Delete ${r.name}`}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog open={!!pendingDelete} title="Delete this room?" description={pendingDelete ? `${pendingDelete.name} will be removed from the explorer. Linked products are not affected.` : undefined} confirmLabel="Delete room" danger loading={remove.isPending} onConfirm={() => pendingDelete && remove.mutate(pendingDelete)} onCancel={() => setPendingDelete(null)} />
    </div>
  );
}
