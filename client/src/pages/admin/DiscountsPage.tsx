import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import type { Coupon } from '@shared/types';
import { cn, formatPrice } from '@/lib/utils';
import { Button, ConfirmDialog, Modal, Skeleton, StatusBadge, useToast } from '@/components/ui';
import { adminApi } from '@/services';
import { errorMessage, formatShortDate } from '@/components/admin/lib';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminTable, type AdminColumn } from './AdminTable';
import { CouponForm, couponToBody, type CouponFormValues } from './CouponForm';

const TYPE_LABEL: Record<Coupon['type'], string> = { percent: 'Percentage', fixed: 'Fixed amount', freeship: 'Free shipping' };

function describe(c: Coupon): string {
  if (c.type === 'percent') return `${c.value}% off${c.maxDiscount ? ` · up to ${formatPrice(c.maxDiscount)}` : ''}`;
  if (c.type === 'fixed') return `${formatPrice(c.value)} off`;
  return 'Free shipping';
}

export default function DiscountsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<{ mode: 'create' } | { mode: 'edit'; coupon: Coupon } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Coupon | null>(null);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'coupons'], queryFn: adminApi.coupons });

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
  const save = useMutation({
    mutationFn: ({ id, v }: { id?: string; v: CouponFormValues }) => (id ? adminApi.updateCoupon(id, couponToBody(v)) : adminApi.createCoupon(couponToBody(v))),
    onSuccess: (c, { id }) => { toast({ title: id ? 'Coupon saved' : 'Coupon created', description: `${c.code} · ${describe(c)}`, kind: 'success' }); setModal(null); invalidate(); },
  });
  const toggle = useMutation({
    mutationFn: ({ c, active }: { c: Coupon; active: boolean }) => adminApi.updateCoupon(c.id, { isActive: active }),
    onSuccess: (c) => { toast({ title: c.isActive ? 'Coupon activated' : 'Coupon deactivated', description: c.code, kind: 'success' }); invalidate(); },
    onError: (err) => toast({ title: 'Coupon not updated', description: errorMessage(err), kind: 'error' }),
  });
  const remove = useMutation({
    mutationFn: (c: Coupon) => adminApi.deleteCoupon(c.id),
    onSuccess: (_, c) => { toast({ title: 'Coupon deleted', description: c.code, kind: 'success' }); invalidate(); },
    onError: (err) => toast({ title: 'Coupon not deleted', description: errorMessage(err), kind: 'error' }),
    onSettled: () => setPendingDelete(null),
  });

  const columns: AdminColumn<Coupon>[] = [
    { key: 'code', header: 'Code', render: (c) => <div><button type="button" onClick={() => setModal({ mode: 'edit', coupon: c })} className="font-mono text-[13px] font-semibold tracking-wide text-ink hover:text-accent">{c.code}</button><p className="text-[12px] text-ink-muted">{TYPE_LABEL[c.type]} · {describe(c)}</p></div> },
    { key: 'min', header: 'Minimum', align: 'right', hideBelow: 'md', render: (c) => <span className="tabular text-ink-muted">{c.minSubtotal ? formatPrice(c.minSubtotal) : '—'}</span> },
    { key: 'usage', header: 'Usage', align: 'right', render: (c) => { const exhausted = c.usageLimit !== null && c.usedCount >= c.usageLimit; return <span className={cn('tabular', exhausted && 'text-danger')}><span className="font-semibold">{c.usedCount}</span>{c.usageLimit !== null && <span className="text-ink-muted"> / {c.usageLimit}</span>}</span>; } },
    { key: 'window', header: 'Window', hideBelow: 'lg', render: (c) => <span className="text-ink-muted tabular">{c.startsAt ? formatShortDate(c.startsAt) : 'Now'} → {c.endsAt ? formatShortDate(c.endsAt) : 'No end'}</span> },
    { key: 'status', header: 'Status', render: (c) => { const expired = !!c.endsAt && new Date(c.endsAt) < new Date(); const scheduled = !!c.startsAt && new Date(c.startsAt) > new Date(); const exhausted = c.usageLimit !== null && c.usedCount >= c.usageLimit; const label = !c.isActive ? 'inactive' : expired ? 'expired' : scheduled ? 'scheduled' : exhausted ? 'exhausted' : 'active'; return <StatusBadge status={label} />; } },
    { key: 'active', header: 'Active', align: 'center', width: 'w-24', render: (c) => <button type="button" role="switch" aria-checked={c.isActive} aria-label={`${c.isActive ? 'Deactivate' : 'Activate'} ${c.code}`} disabled={toggle.isPending && toggle.variables?.c.id === c.id} onClick={() => toggle.mutate({ c, active: !c.isActive })} className={cn('relative inline-flex h-5 w-9 items-center rounded-full border transition-colors disabled:opacity-50', c.isActive ? 'border-ink bg-ink' : 'border-line-strong bg-surface-2')}><span className={cn('absolute h-3.5 w-3.5 rounded-full transition-transform', c.isActive ? 'translate-x-[18px] bg-canvas' : 'translate-x-[3px] bg-ink-muted')} /></button> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right', width: 'w-20', render: (c) => <button type="button" onClick={() => setPendingDelete(c)} className="flex h-8 w-8 items-center justify-center text-ink-muted transition-colors hover:bg-danger/10 hover:text-danger" aria-label={`Delete ${c.code}`}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></button> },
  ];

  return (
    <div className="space-y-8">
      <AdminPageHeader eyebrow="Catalogue" title="Discounts" description="Promotion codes customers enter at checkout. Percentages store whole numbers; amounts are in dollars here and cents in the API." actions={<Button icon={<Plus className="h-4 w-4" strokeWidth={1.5} />} onClick={() => setModal({ mode: 'create' })}>New coupon</Button>} />
      {isLoading ? <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div> : (
        <AdminTable columns={columns} rows={data ?? []} rowKey={(c) => c.id} error={error} onRetry={() => void refetch()} dense emptyTitle="No coupons yet" emptyDescription="Create a welcome or seasonal code to reward customers." emptyAction={<Button size="sm" onClick={() => setModal({ mode: 'create' })}>New coupon</Button>} caption={data ? `${data.length} coupon${data.length === 1 ? '' : 's'}` : undefined} maxHeight={720} />
      )}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === 'edit' ? `Edit ${modal.coupon.code}` : 'New coupon'} description="Codes are case-insensitive at checkout." size="lg">
        {modal && <CouponForm key={modal.mode === 'edit' ? modal.coupon.id : 'new'} coupon={modal.mode === 'edit' ? modal.coupon : undefined} existingCodes={data?.map((c) => c.code)} saving={save.isPending} onCancel={() => setModal(null)} onSubmit={async (v) => { try { await save.mutateAsync({ id: modal.mode === 'edit' ? modal.coupon.id : undefined, v }); } catch (err) { toast({ title: 'Coupon not saved', description: errorMessage(err), kind: 'error' }); throw err; } }} />}
      </Modal>
      <ConfirmDialog open={!!pendingDelete} title="Delete this coupon?" description={pendingDelete ? `${pendingDelete.code} (${describe(pendingDelete)}) will stop working immediately. Past orders keep their discount.` : undefined} confirmLabel="Delete coupon" danger loading={remove.isPending} onConfirm={() => pendingDelete && remove.mutate(pendingDelete)} onCancel={() => setPendingDelete(null)} />
    </div>
  );
}
