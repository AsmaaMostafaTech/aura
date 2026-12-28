import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Ban, CheckCircle2, Search, ShieldCheck } from 'lucide-react';
import type { AdminCustomer, AdminOrderRow, UserRole } from '@shared/types';
import { cn, formatPrice, formatDate, initials } from '@/lib/utils';
import { Button, ConfirmDialog, Drawer, ErrorState, Skeleton, StatusBadge, useToast } from '@/components/ui';
import { useDebounce } from '@/hooks';
import { adminApi } from '@/services';
import { errorMessage, formatDateTime, ROLE_LABELS } from '@/components/admin/lib';
import { useUrlState } from '@/components/admin/useUrlState';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminTable, type AdminColumn } from './AdminTable';

const PAGE_SIZE = 20;
const ROLES: UserRole[] = ['customer', 'admin', 'superadmin'];

export default function CustomersPage() {
  const { get, getNumber, update } = useUrlState();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const me = useAuthRole();
  const q = get('q'); const page = getNumber('page', 1); const openId = get('open') || null;
  const [term, setTerm] = useState(q);
  const debounced = useDebounce(term, 300);
  const [confirm, setConfirm] = useState<{ kind: 'status'; c: AdminCustomer } | { kind: 'role'; c: AdminCustomer; role: UserRole } | null>(null);

  useEffect(() => { setTerm(q); }, [q]);
  useEffect(() => { if (debounced !== q) update({ q: debounced || null, page: null }, { replace: true }); }, [debounced, q, update]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isLoading, error, refetch, isFetching } = useQuery({ queryKey: ['admin', 'customers', { q, page, pageSize: PAGE_SIZE }], queryFn: () => adminApi.customers({ q: q || undefined, page, pageSize: PAGE_SIZE }) });
  const detail = useQuery({ queryKey: ['admin', 'customer', openId], queryFn: () => adminApi.customer(openId!), enabled: !!openId });

  const invalidate = () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] }); if (openId) void queryClient.invalidateQueries({ queryKey: ['admin', 'customer', openId] }); };
  const setStatus = useMutation({
    mutationFn: ({ c, status }: { c: AdminCustomer; status: 'active' | 'blocked' }) => adminApi.updateCustomer(c.id, { status }),
    onSuccess: (r) => { toast({ title: r.status === 'blocked' ? 'Customer blocked' : 'Customer unblocked', description: r.email, kind: 'success' }); invalidate(); },
    onError: (err) => toast({ title: 'Update failed', description: errorMessage(err), kind: 'error' }),
    onSettled: () => setConfirm(null),
  });
  const setRole = useMutation({
    mutationFn: ({ c, role }: { c: AdminCustomer; role: UserRole }) => adminApi.changeRole(c.id, role),
    onSuccess: (r) => { toast({ title: 'Role updated', description: `${r.email} is now ${ROLE_LABELS[r.role]}`, kind: 'success' }); invalidate(); },
    onError: (err) => toast({ title: 'Role not updated', description: errorMessage(err), kind: 'error' }),
    onSettled: () => setConfirm(null),
  });

  const columns: AdminColumn<AdminCustomer>[] = [
    { key: 'name', header: 'Customer', render: (c) => <div className="flex items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line-strong text-[11px] font-bold text-ink">{initials(c.name)}</span><div className="min-w-0"><p className="truncate font-medium text-ink">{c.name}</p><p className="truncate text-[12px] text-ink-muted">{c.email}</p></div></div> },
    { key: 'role', header: 'Role', hideBelow: 'md', render: (c) => <span className={cn('text-[12px] font-semibold uppercase tracking-[0.12em]', c.role === 'customer' ? 'text-ink-muted' : 'text-accent')}>{ROLE_LABELS[c.role]}</span> },
    { key: 'orders', header: 'Orders', align: 'right', render: (c) => <span className="tabular">{c.ordersCount}</span> },
    { key: 'spent', header: 'Spent', align: 'right', render: (c) => <span className="font-semibold tabular">{formatPrice(c.totalSpent)}</span> },
    { key: 'last', header: 'Last order', align: 'right', hideBelow: 'lg', render: (c) => <span className="text-ink-muted tabular">{c.lastOrderAt ? formatDate(c.lastOrderAt, 'short') : '—'}</span> },
    { key: 'joined', header: 'Joined', align: 'right', hideBelow: 'lg', render: (c) => <span className="text-ink-muted tabular">{formatDate(c.createdAt, 'short')}</span> },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
  ];

  const self = (c: AdminCustomer) => c.email === me.email;

  return (
    <div className="space-y-8">
      <AdminPageHeader eyebrow="Commerce" title="Customers" description="Accounts, lifetime value and access. Select a row to see the full record." actions={
        <form onSubmit={(e) => { e.preventDefault(); update({ q: term || null, page: null }); }} role="search" className="relative">
          <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search name or email" aria-label="Search customers" className="h-12 w-72 max-w-full border-b border-line-strong bg-transparent pl-7 pr-4 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink" />
        </form>
      }>
        {me.role === 'superadmin' && <p className="flex items-center gap-2 text-[12px] text-ink-muted"><ShieldCheck className="h-4 w-4 text-accent" strokeWidth={1.5} /> You are a super admin — role changes are enabled.</p>}
      </AdminPageHeader>

      <AdminTable
        columns={columns} rows={data?.items ?? []} rowKey={(c) => c.id} loading={isLoading} loadingRows={8} error={error} onRetry={() => void refetch()}
        onRowClick={(c) => update({ open: c.id }, { replace: true })}
        emptyTitle={q ? 'No customers match' : 'No customers yet'} emptyDescription={q ? 'Try another name or email.' : 'Accounts created in the store appear here.'}
        emptyAction={q ? <Button variant="outline" size="sm" onClick={() => { setTerm(''); update({ q: null, page: null }); }}>Clear search</Button> : undefined}
        page={page} totalPages={data?.totalPages ?? 1} onPage={(p) => update({ page: p === 1 ? null : p })} total={data?.total} pageSize={PAGE_SIZE}
        caption={isFetching && !isLoading ? 'Updating…' : undefined} maxHeight={720}
      />

      <Drawer open={!!openId} onClose={() => update({ open: null }, { replace: true })} width="max-w-lg" title={detail.data ? <div><div className="eyebrow text-ink-muted">Customer</div><h3 className="font-display text-[24px] text-ink">{detail.data.name}</h3></div> : 'Customer'}>
        {detail.isLoading && <div className="space-y-3 p-6"><Skeleton className="h-20 w-full" /><Skeleton className="h-40 w-full" /></div>}
        {detail.error && <ErrorState message={errorMessage(detail.error)} onRetry={() => void detail.refetch()} />}
        {detail.data && <CustomerDetail c={detail.data} isSuper={me.role === 'superadmin'} isSelf={self(detail.data)} onStatus={() => setConfirm({ kind: 'status', c: detail.data! })} onRole={(role) => setConfirm({ kind: 'role', c: detail.data!, role })} onOrder={(id) => navigate(`/admin/orders/${id}`)} onClose={() => update({ open: null }, { replace: true })} />}
      </Drawer>

      {confirm?.kind === 'status' && (
        <ConfirmDialog open title={confirm.c.status === 'blocked' ? `Unblock ${confirm.c.name}?` : `Block ${confirm.c.name}?`} description={confirm.c.status === 'blocked' ? 'They will be able to sign in and place orders again.' : 'They will not be able to sign in or place orders. Order history is kept.'} confirmLabel={confirm.c.status === 'blocked' ? 'Unblock' : 'Block customer'} danger={confirm.c.status !== 'blocked'} loading={setStatus.isPending} onConfirm={() => setStatus.mutate({ c: confirm.c, status: confirm.c.status === 'blocked' ? 'active' : 'blocked' })} onCancel={() => setConfirm(null)} />
      )}
      {confirm?.kind === 'role' && (
        <ConfirmDialog open title={`Change role to ${ROLE_LABELS[confirm.role]}?`} description={`${confirm.c.name} (${confirm.c.email}) will ${confirm.role === 'customer' ? 'lose back-office access' : 'gain back-office access'}.`} confirmLabel="Change role" danger={confirm.role === 'superadmin'} loading={setRole.isPending} onConfirm={() => setRole.mutate({ c: confirm.c, role: confirm.role })} onCancel={() => setConfirm(null)} />
      )}
    </div>
  );
}

function useAuthRole(): { role: UserRole; email: string } {
  const user = useAuthStoreUser();
  return { role: user?.role ?? 'customer', email: user?.email ?? '' };
}
import { useAuthStore } from '@/store/auth';
function useAuthStoreUser() { return useAuthStore((s) => s.user); }

function CustomerDetail({ c, isSuper, isSelf, onStatus, onRole, onOrder, onClose }: { c: AdminCustomer & { orders: AdminOrderRow[] }; isSuper: boolean; isSelf: boolean; onStatus: () => void; onRole: (r: UserRole) => void; onOrder: (id: string) => void; onClose: () => void }) {
  const [role, setRole] = useState<UserRole>(c.role);
  return (
    <div className="space-y-8 p-6">
      <div className="flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-line-strong text-[14px] font-bold text-ink">{initials(c.name)}</span>
        <div className="min-w-0 flex-1"><p className="font-semibold text-ink">{c.email}</p><p className="text-[12px] text-ink-muted">{c.phone ?? 'No phone'} · joined {formatDate(c.createdAt)}</p><div className="mt-2 flex flex-wrap gap-2"><StatusBadge status={c.status} /><span className="eyebrow text-accent">{ROLE_LABELS[c.role]}</span></div></div>
        <button type="button" onClick={onClose} className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-muted hover:text-ink">Close</button>
      </div>
      <div className="grid grid-cols-3 gap-4 border-t border-line pt-4 text-center">
        <div><p className="font-display text-[24px] tabular text-ink">{c.ordersCount}</p><p className="eyebrow text-ink-muted">Orders</p></div>
        <div><p className="font-display text-[24px] tabular text-ink">{formatPrice(c.totalSpent)}</p><p className="eyebrow text-ink-muted">Spent</p></div>
        <div><p className="font-display text-[20px] tabular text-ink">{c.lastOrderAt ? formatDate(c.lastOrderAt, 'short') : '—'}</p><p className="eyebrow text-ink-muted">Last order</p></div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Button size="sm" variant={c.status === 'blocked' ? 'outline' : 'danger'} icon={c.status === 'blocked' ? <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Ban className="h-3.5 w-3.5" strokeWidth={1.5} />} onClick={onStatus} disabled={isSelf}>{c.status === 'blocked' ? 'Unblock' : 'Block'}</Button>
        {isSuper ? (
          <div className="flex items-center gap-2">
            <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value as UserRole)} disabled={isSelf} className="select-chevron h-9 border-b border-line-strong bg-transparent pr-9 text-[13px] text-ink outline-none focus:border-ink disabled:opacity-50">{ROLES.map((r) => <option key={r} value={r} className="bg-surface text-ink">{ROLE_LABELS[r]}</option>)}</select>
            <Button size="sm" variant="outline" disabled={isSelf || role === c.role} onClick={() => onRole(role)}>Change role</Button>
          </div>
        ) : <p className="text-[12px] text-ink-muted">Role changes require a super admin.</p>}
        {isSelf && <p className="text-[12px] text-ink-muted">You cannot block or demote your own account.</p>}
      </div>
      <div>
        <h4 className="eyebrow mb-3 border-b border-line pb-3 text-ink-muted">Order history</h4>
        {c.orders.length === 0 ? <p className="py-6 text-center text-[13px] text-ink-muted">No orders yet.</p> : (
          <ul className="divide-y divide-line">{c.orders.map((o) => <li key={o.id}><button type="button" onClick={() => onOrder(o.id)} className="flex w-full items-center gap-3 py-3 text-left text-[13px] hover:bg-surface-2/60"><span className="font-semibold text-ink">{o.number}</span><span className="flex-1 text-ink-muted">{formatDateTime(o.placedAt)}</span><StatusBadge status={o.status} /><span className="w-20 text-right font-semibold tabular">{formatPrice(o.total)}</span></button></li>)}</ul>
        )}
      </div>
    </div>
  );
}
