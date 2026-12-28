import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { ORDER_STATUS_LABELS } from '@shared/constants';
import type { AdminOrderRow, OrderStatus } from '@shared/types';
import { formatPrice } from '@/lib/utils';
import { Button, StatusBadge } from '@/components/ui';
import { useDebounce } from '@/hooks';
import { adminApi } from '@/services';
import { errorMessage, formatDateTime } from '@/components/admin/lib';
import { useUrlState } from '@/components/admin/useUrlState';
import { AdminPageHeader, FilterChips } from './AdminPageHeader';
import { AdminTable, type AdminColumn } from './AdminTable';
import { useAdminLiveContext } from './socket';

const PAGE_SIZE = 20;
type StatusFilter = OrderStatus | 'all';

export default function OrdersPage() {
  const { get, getNumber, update } = useUrlState();
  const navigate = useNavigate();
  const { connected } = useAdminLiveContext();
  const status = (get('status', 'all') as StatusFilter);
  const q = get('q');
  const page = getNumber('page', 1);
  const [term, setTerm] = useState(q);
  const debounced = useDebounce(term, 300);

  useEffect(() => { setTerm(q); }, [q]);
  useEffect(() => { if (debounced !== q) update({ q: debounced || null, page: null }, { replace: true }); }, [debounced, q, update]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'orders', { status, q, page, pageSize: PAGE_SIZE }],
    queryFn: () => adminApi.orders({ status: status === 'all' ? undefined : status, q: q || undefined, page, pageSize: PAGE_SIZE }),
  });

  const columns: AdminColumn<AdminOrderRow>[] = [
    { key: 'number', header: 'Order', render: (o) => <span className="font-semibold text-ink">{o.number}</span> },
    { key: 'customer', header: 'Customer', render: (o) => <div className="min-w-0"><div className="truncate text-ink">{o.customer}</div><div className="truncate text-[12px] text-ink-muted">{o.email}</div></div> },
    { key: 'items', header: 'Items', align: 'right', render: (o) => <span className="tabular">{o.itemsCount}</span> },
    { key: 'total', header: 'Total', align: 'right', render: (o) => <span className="font-semibold tabular">{formatPrice(o.total)}</span> },
    { key: 'payment', header: 'Payment', hideBelow: 'md', render: (o) => <StatusBadge status={o.paymentStatus} /> },
    { key: 'status', header: 'Status', render: (o) => <StatusBadge status={o.status} /> },
    { key: 'date', header: 'Placed', align: 'right', hideBelow: 'lg', render: (o) => <span className="text-ink-muted tabular">{formatDateTime(o.placedAt)}</span> },
  ];

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Commerce" title="Orders"
        description={connected ? 'Live — new orders appear automatically.' : 'Order history and fulfilment.'}
        actions={
          <form onSubmit={(e) => { e.preventDefault(); update({ q: term || null, page: null }); }} role="search" className="relative">
            <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
            <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search number, customer, email" aria-label="Search orders" className="h-12 w-72 max-w-full border-b border-line-strong bg-transparent pl-7 pr-4 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink" />
          </form>
        }
      >
        <FilterChips<StatusFilter>
          label="Filter by status"
          value={status}
          onChange={(v) => update({ status: v === 'all' ? null : v, page: null })}
          options={[{ value: 'all', label: 'All' }, ...(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] }))]}
        />
      </AdminPageHeader>

      <AdminTable
        columns={columns}
        rows={data?.items ?? []}
        rowKey={(o) => o.id}
        loading={isLoading}
        loadingRows={8}
        error={error}
        onRetry={() => void refetch()}
        onRowClick={(o) => navigate(`/admin/orders/${o.id}`)}
        emptyTitle={q || status !== 'all' ? 'No orders match' : 'No orders yet'}
        emptyDescription={q || status !== 'all' ? 'Try a different search or status.' : 'Orders placed in the store will appear here.'}
        emptyAction={q || status !== 'all' ? <Button variant="outline" size="sm" onClick={() => { setTerm(''); update({ q: null, status: null, page: null }); }}>Clear filters</Button> : undefined}
        page={page}
        totalPages={data?.totalPages ?? 1}
        onPage={(p) => update({ page: p === 1 ? null : p })}
        total={data?.total}
        pageSize={PAGE_SIZE}
        caption={isFetching && !isLoading ? 'Updating…' : undefined}
        maxHeight={640}
      />
    </div>
  );
}
