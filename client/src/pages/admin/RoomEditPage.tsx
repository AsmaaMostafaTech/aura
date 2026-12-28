import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, ErrorState, Skeleton, useToast } from '@/components/ui';
import { adminApi } from '@/services';
import { errorMessage } from '@/components/admin/lib';
import { AdminBackLink, AdminPageHeader } from './AdminPageHeader';
import { RoomSceneForm, roomToBody } from './RoomSceneForm';

export default function RoomEditPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const roomsQ = useQuery({ queryKey: ['admin', 'rooms'], queryFn: adminApi.rooms, enabled: !!id });
  const room = id ? roomsQ.data?.find((r) => r.id === id) : undefined;

  const invalidate = () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] }); void queryClient.invalidateQueries({ queryKey: ['rooms'] }); };
  const save = useMutation({
    mutationFn: (body: ReturnType<typeof roomToBody>) => (id ? adminApi.updateRoom(id, body) : adminApi.createRoom(body)),
    onSuccess: (r) => { toast({ title: isNew ? 'Room created' : 'Room saved', description: r.name, kind: 'success' }); invalidate(); navigate('/admin/rooms'); },
  });
  const remove = useMutation({
    mutationFn: () => adminApi.deleteRoom(id!),
    onSuccess: () => { toast({ title: 'Room deleted', kind: 'success' }); invalidate(); navigate('/admin/rooms'); },
    onError: (err) => toast({ title: 'Room not deleted', description: errorMessage(err), kind: 'error' }),
  });

  if (roomsQ.error) return <ErrorState message={errorMessage(roomsQ.error, 'Room not found')} onRetry={() => void roomsQ.refetch()} className="py-24" />;
  if (!isNew && (roomsQ.isLoading || !room)) return isNew ? null : <Skeleton className="h-[640px] w-full" />;

  return (
    <div className="space-y-6">
      <AdminBackLink to="/admin/rooms">Rooms</AdminBackLink>
      <AdminPageHeader compact eyebrow={isNew ? 'Catalogue · New room' : 'Catalogue · Edit room'} title={room?.name ?? 'New room'} description={room ? `${room.slug} · ${room.items.length} items · opens in the immersive explorer.` : 'Compose a scene the explorer renders in 3D.'} actions={!isNew && <Button variant="danger" icon={<Trash2 className="h-4 w-4" strokeWidth={1.5} />} onClick={() => setConfirmDelete(true)}>Delete room</Button>} />
      <RoomSceneForm key={room?.id ?? 'new'} room={room} saving={save.isPending} onCancel={() => navigate('/admin/rooms')} onSave={async (body) => { try { await save.mutateAsync(body); } catch (err) { toast({ title: isNew ? 'Room not created' : 'Room not saved', description: errorMessage(err), kind: 'error' }); throw err; } }} />
      <ConfirmDialog open={confirmDelete} title="Delete this room?" description={room ? `${room.name} will be removed from the explorer. Linked products are not affected.` : undefined} confirmLabel="Delete room" danger loading={remove.isPending} onConfirm={() => remove.mutate()} onCancel={() => setConfirmDelete(false)} />
    </div>
  );
}
