import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Save } from 'lucide-react';
import type { AdminProductRow } from '@shared/types';
import { cn, formatPrice } from '@/lib/utils';
import { Button, Skeleton, useToast } from '@/components/ui';
import { adminApi } from '@/services';
import { exportCsv, errorMessage, STOCK_TONE_CLASS, stockLabel, stockTone } from '@/components/admin/lib';
import { useUrlState } from '@/components/admin/useUrlState';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminTable, type AdminColumn } from './AdminTable';
import { FilterChips } from './AdminPageHeader';

type Edit = { stock: number; lowStockThreshold: number };

export default function InventoryPage() {
  const { get, update } = useUrlState();
  const view = get('view', 'all') === 'low' ? 'low' : 'all';
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const { data, isLoading, error, refetch, isFetching } = useQuery({ queryKey: ['admin', 'inventory', view], queryFn: () => adminApi.inventory(view === 'low' ? 'low' : undefined) });

  useEffect(() => { setEdits({}); }, [view, data]);

  const save = useMutation({
    mutationFn: ({ row, edit }: { row: AdminProductRow; edit: Edit }) => adminApi.updateStock(row.id, edit.stock, edit.lowStockThreshold),
    onSuccess: (p) => {
      toast({ title: 'Stock updated', description: `${p.name} · ${p.stock} in stock`, kind: 'success' });
      setEdits((e) => { const { [p.id]: _, ...rest } = e; return rest; });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inventory'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast({ title: 'Stock not updated', description: errorMessage(err), kind: 'error' }),
  });

  const rows = data ?? [];
  const setEdit = (row: AdminProductRow, patch: Partial<Edit>) => setEdits((e) => { const prev = e[row.id]; const base: Edit = prev ? { ...prev } : { stock: row.stock, lowStockThreshold: row.lowStockThreshold }; return { ...e, [row.id]: { ...base, ...patch } }; });
  const exportRows = () => {
    exportCsv(`aura-inventory-${new Date().toISOString().slice(0, 10)}${view === 'low' ? '-low-stock' : ''}.csv`, ['SKU', 'Product', 'Category', 'Price (USD)', 'Stock', 'Low stock threshold', 'Status', 'Active'], rows.map((r) => [r.sku, r.name, r.category.name, (r.price / 100).toFixed(2), r.stock, r.lowStockThreshold, stockLabel(r.stock, r.lowStockThreshold), r.isActive ? 'Yes' : 'No']));
  };

  const columns: AdminColumn<AdminProductRow>[] = [
    { key: 'name', header: 'Product', render: (r) => <div className="min-w-0"><p className="truncate font-medium text-ink">{r.name}</p><p className="font-mono text-[11px] text-ink-muted">{r.sku}</p></div> },
    { key: 'category', header: 'Category', hideBelow: 'md', render: (r) => r.category.name },
    { key: 'price', header: 'Price', align: 'right', hideBelow: 'sm', render: (r) => <span className="tabular">{formatPrice(r.price)}</span> },
    { key: 'stock', header: 'Stock', align: 'right', width: 'w-28', render: (r) => { const v = edits[r.id]?.stock ?? r.stock; return <input type="number" min={0} aria-label={`Stock for ${r.name}`} value={v} onChange={(e) => setEdit(r, { stock: Math.max(0, Math.floor(Number(e.target.value)) || 0) })} className={cn('h-9 w-20 border-b bg-transparent text-right text-[13px] font-semibold tabular outline-none transition-colors focus:border-ink', STOCK_TONE_CLASS[stockTone(v, edits[r.id]?.lowStockThreshold ?? r.lowStockThreshold)], v !== r.stock ? 'border-accent' : 'border-line-strong')} /> } },
    { key: 'threshold', header: 'Low-stock threshold', align: 'right', width: 'w-32', hideBelow: 'sm', render: (r) => { const v = edits[r.id]?.lowStockThreshold ?? r.lowStockThreshold; return <input type="number" min={0} aria-label={`Low-stock threshold for ${r.name}`} value={v} onChange={(e) => setEdit(r, { lowStockThreshold: Math.max(0, Math.floor(Number(e.target.value)) || 0) })} className={cn('h-9 w-20 border-b bg-transparent text-right text-[13px] tabular outline-none transition-colors focus:border-ink', v !== r.lowStockThreshold ? 'border-accent' : 'border-line-strong')} /> } },
    { key: 'status', header: 'Status', render: (r) => { const e = edits[r.id]; const tone = stockTone(e?.stock ?? r.stock, e?.lowStockThreshold ?? r.lowStockThreshold); return <span className={cn('text-[12px] font-semibold uppercase tracking-[0.12em]', STOCK_TONE_CLASS[tone])}>{stockLabel(e?.stock ?? r.stock, e?.lowStockThreshold ?? r.lowStockThreshold)}</span>; } },
    { key: 'save', header: <span className="sr-only">Save</span>, align: 'right', width: 'w-24', render: (r) => { const e = edits[r.id]; const dirty = !!e && (e.stock !== r.stock || e.lowStockThreshold !== r.lowStockThreshold); return <Button size="sm" variant={dirty ? 'primary' : 'ghost'} disabled={!dirty} loading={save.isPending && save.variables?.row.id === r.id} onClick={() => e && save.mutate({ row: r, edit: e })} icon={<Save className="h-3.5 w-3.5" strokeWidth={1.5} />}>Save</Button>; } },
  ];

  return (
    <div className="space-y-8">
      <AdminPageHeader eyebrow="Catalogue" title="Inventory" description="Adjust stock and low-stock thresholds inline. Changes apply immediately to the store." actions={<Button variant="outline" icon={<Download className="h-4 w-4" strokeWidth={1.5} />} onClick={exportRows} disabled={rows.length === 0}>Export CSV</Button>}>
        <FilterChips label="Stock view" value={view} onChange={(v) => update({ view: v === 'low' ? 'low' : null })} options={[{ value: 'all', label: 'All' }, { value: 'low', label: 'Low stock' }]} />
      </AdminPageHeader>
      {isLoading ? <div className="space-y-2">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div> : (
        <AdminTable
          columns={columns} rows={rows} rowKey={(r) => r.id} loadingRows={8} error={error} onRetry={() => void refetch()} dense
          emptyTitle={view === 'low' ? 'No low-stock items' : 'No products'} emptyDescription={view === 'low' ? 'Every product is above its threshold.' : 'Add products to start tracking stock.'}
          emptyAction={view === 'low' ? <Button variant="outline" size="sm" onClick={() => update({ view: null })}>Show all</Button> : undefined}
          caption={isFetching && !isLoading ? 'Updating…' : `${rows.length} product${rows.length === 1 ? '' : 's'}${view === 'low' ? ' at or below threshold' : ''}`}
          maxHeight={720}
        />
      )}
    </div>
  );
}
