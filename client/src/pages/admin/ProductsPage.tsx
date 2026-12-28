import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { AdminProductRow, Category } from '@shared/types';
import { cn, formatPrice, formatDate } from '@/lib/utils';
import { Button, ConfirmDialog, ImageSmart, Select, StatusBadge, Tip, useToast } from '@/components/ui';
import { useDebounce } from '@/hooks';
import { adminApi } from '@/services';
import { errorMessage, stockLabel, STOCK_TONE_CLASS, stockTone } from '@/components/admin/lib';
import { productToPayload } from '@/components/admin/productSchema';
import { useUrlState } from '@/components/admin/useUrlState';
import { AdminPageHeader, FilterChips } from './AdminPageHeader';
import { AdminTable, type AdminColumn, type SortState } from './AdminTable';

const PAGE_SIZE = 20;
const SORTS = [
  { value: 'newest', label: 'Newest' }, { value: 'featured', label: 'Featured' }, { value: 'popular', label: 'Popular' }, { value: 'priceAsc', label: 'Price: low to high' },
  { value: 'priceDesc', label: 'Price: high to low' }, { value: 'rating', label: 'Best rated' },
];
type StatusFilter = 'all' | 'active' | 'inactive' | 'low';

export default function ProductsPage() {
  const { get, getNumber, update } = useUrlState();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const q = get('q'); const category = get('category'); const status = get('status', 'all') as StatusFilter; const sort = get('sort', 'newest'); const page = getNumber('page', 1);
  const [term, setTerm] = useState(q);
  const debounced = useDebounce(term, 300);
  const [pendingDelete, setPendingDelete] = useState<AdminProductRow | null>(null);

  useEffect(() => { setTerm(q); }, [q]);
  useEffect(() => { if (debounced !== q) update({ q: debounced || null, page: null }, { replace: true }); }, [debounced, q, update]); // eslint-disable-line react-hooks/exhaustive-deps

  const categoriesQ = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories });
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'products', { q, category, status, sort, page, pageSize: PAGE_SIZE }],
    queryFn: () => adminApi.products({ q: q || undefined, category: category || undefined, status, sort, page, pageSize: PAGE_SIZE }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'inventory'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };

  const remove = useMutation({
    mutationFn: (row: AdminProductRow) => adminApi.deleteProduct(row.id),
    onSuccess: (_, row) => { toast({ title: 'Product deleted', description: row.name, kind: 'success' }); invalidate(); },
    onError: (err) => toast({ title: 'Product not deleted', description: errorMessage(err), kind: 'error' }),
    onSettled: () => setPendingDelete(null),
  });

  const duplicate = useMutation({
    mutationFn: async (row: AdminProductRow) => {
      const body = productToPayload(await adminApi.product(row.id));
      return adminApi.createProduct({ ...body, name: `${body.name} (copy)`, slug: `${body.slug}-copy`, sku: `${body.sku}-COPY`, isActive: false, isFeatured: false, trendingRank: null });
    },
    onSuccess: (created) => { toast({ title: 'Product duplicated', description: `${created.name} was created as a draft (inactive).`, kind: 'success', action: { label: 'Open', onClick: () => navigate(`/admin/products/${created.id}/edit`) } }); invalidate(); },
    onError: (err) => toast({ title: 'Duplication failed', description: errorMessage(err), kind: 'error' }),
  });

  const columns: AdminColumn<AdminProductRow>[] = [
    { key: 'name', header: 'Product', render: (p) => (
        <div className="flex items-center gap-3">
          <ImageSmart src={p.image} alt={p.name} className="h-12 w-10 shrink-0" />
          <div className="min-w-0"><Link to={`/admin/products/${p.id}/edit`} className="block truncate font-medium text-ink hover:text-accent">{p.name}</Link><div className="truncate text-[12px] text-ink-muted">{p.tagline}</div></div>
        </div>
      ) },
    { key: 'sku', header: 'SKU', hideBelow: 'md', render: (p) => <span className="font-mono text-[12px] text-ink-muted">{p.sku}</span> },
    { key: 'category', header: 'Category', hideBelow: 'lg', render: (p) => p.category.name },
    { key: 'price', header: 'Price', align: 'right', sortable: true, render: (p) => <span className="tabular"><span className="font-semibold">{formatPrice(p.price)}</span>{p.compareAtPrice && p.compareAtPrice > p.price && <span className="ml-1.5 text-[12px] text-ink-faint line-through">{formatPrice(p.compareAtPrice)}</span>}</span> },
    { key: 'stock', header: 'Stock', align: 'right', render: (p) => <span className={cn('font-semibold tabular', STOCK_TONE_CLASS[stockTone(p.stock, p.lowStockThreshold)])} title={stockLabel(p.stock, p.lowStockThreshold)}>{p.stock}</span> },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.isActive ? 'active' : 'inactive'} /> },
    { key: 'updatedAt', header: 'Updated', align: 'right', hideBelow: 'xl', render: (p) => <span className="text-ink-muted tabular">{formatDate(p.updatedAt, 'short')}</span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right', width: 'w-32', render: (p) => (
        <div className="flex items-center justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
          <Tip label="Edit"><Link to={`/admin/products/${p.id}/edit`} className="flex h-8 w-8 items-center justify-center text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink" aria-label={`Edit ${p.name}`}><Pencil className="h-4 w-4" strokeWidth={1.5} /></Link></Tip>
          <Tip label="Duplicate"><button type="button" disabled={duplicate.isPending} onClick={() => duplicate.mutate(p)} className="flex h-8 w-8 items-center justify-center text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-40" aria-label={`Duplicate ${p.name}`}><Copy className="h-4 w-4" strokeWidth={1.5} /></button></Tip>
          <Tip label="Delete"><button type="button" onClick={() => setPendingDelete(p)} className="flex h-8 w-8 items-center justify-center text-ink-muted transition-colors hover:bg-danger/10 hover:text-danger" aria-label={`Delete ${p.name}`}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></button></Tip>
        </div>
      ) },
  ];

  const sortState: SortState | null = sort === 'priceAsc' ? { key: 'price', dir: 'asc' } : sort === 'priceDesc' ? { key: 'price', dir: 'desc' } : null;
  const filtered = !!(q || category || status !== 'all');

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Catalogue" title="Products" description="Manage the collection: pricing, stock, options and imagery."
        actions={<>
          <form onSubmit={(e) => { e.preventDefault(); update({ q: term || null, page: null }); }} role="search" className="relative">
            <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
            <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search name, tagline, description" aria-label="Search products" className="h-12 w-72 max-w-full border-b border-line-strong bg-transparent pl-7 pr-4 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink" />
          </form>
          <Button to="/admin/products/new" icon={<Plus className="h-4 w-4" strokeWidth={1.5} />}>New product</Button>
        </>}
      >
        <div className="flex flex-wrap items-end gap-3">
          <FilterChips<StatusFilter> label="Status" value={status} onChange={(v) => update({ status: v === 'all' ? null : v, page: null })} options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'low', label: 'Low stock' }]} />
          <Select aria-label="Category" className="h-9 w-44 text-[13px]" value={category} onChange={(e) => update({ category: e.target.value || null, page: null })} options={[{ value: '', label: 'All categories' }, ...(categoriesQ.data ?? []).map((c: Category) => ({ value: c.slug, label: c.name }))]} />
          <Select aria-label="Sort" className="h-9 w-52 text-[13px]" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? null : e.target.value, page: null })} options={SORTS} />
          {filtered && <Button variant="ghost" size="sm" onClick={() => { setTerm(''); update({ q: null, category: null, status: null, page: null }); }}>Clear filters</Button>}
        </div>
      </AdminPageHeader>

      <AdminTable
        columns={columns}
        rows={data?.items ?? []}
        rowKey={(p) => p.id}
        loading={isLoading}
        loadingRows={8}
        error={error}
        onRetry={() => void refetch()}
        onRowClick={(p) => navigate(`/admin/products/${p.id}/edit`)}
        emptyTitle={filtered ? 'No products match' : 'No products yet'}
        emptyDescription={filtered ? 'Try another search or filter.' : 'Create your first product to start selling.'}
        emptyAction={filtered ? <Button variant="outline" size="sm" onClick={() => { setTerm(''); update({ q: null, category: null, status: null, page: null }); }}>Clear filters</Button> : <Button size="sm" to="/admin/products/new" icon={<Plus className="h-4 w-4" strokeWidth={1.5} />}>New product</Button>}
        sort={sortState}
        onSort={(s) => update({ sort: s.dir === 'asc' ? 'priceAsc' : 'priceDesc', page: null })}
        page={page}
        totalPages={data?.totalPages ?? 1}
        onPage={(p) => update({ page: p === 1 ? null : p })}
        total={data?.total}
        pageSize={PAGE_SIZE}
        caption={isFetching && !isLoading ? 'Updating…' : data ? `${data.total} product${data.total === 1 ? '' : 's'}` : undefined}
        maxHeight={720}
      />

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this product?"
        description={pendingDelete ? `${pendingDelete.name} will be removed from the catalogue. Existing orders keep their line items.` : undefined}
        confirmLabel="Delete product"
        danger
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete)}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
