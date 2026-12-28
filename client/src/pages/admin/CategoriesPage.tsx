import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Category } from '@shared/types';
import { formatDate } from '@/lib/utils';
import { Badge, Button, ConfirmDialog, ImageSmart, Skeleton, useToast } from '@/components/ui';
import { adminApi } from '@/services';
import { errorMessage } from '@/components/admin/lib';
import { AdminPageHeader } from './AdminPageHeader';
import { CategoryForm, type CategoryFormValues } from './CategoryForm';

type Editing = { mode: 'create' } | { mode: 'edit'; id: string } | null;

export default function CategoriesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Editing>(null);
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
  };
  const save = useMutation({
    mutationFn: (v: CategoryFormValues & { id?: string }) => {
      const body = { name: v.name, slug: v.slug, description: v.description, imageUrl: v.imageUrl, displayOrder: v.displayOrder };
      return v.id ? adminApi.updateCategory(v.id, body) : adminApi.createCategory(body);
    },
    onSuccess: (c, v) => { toast({ title: v.id ? 'Category saved' : 'Category created', description: c.name, kind: 'success' }); setEditing(null); setFormError(null); invalidate(); },
    onError: (err) => setFormError(errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (c: Category) => adminApi.deleteCategory(c.id),
    onSuccess: (_, c) => { toast({ title: 'Category deleted', description: c.name, kind: 'success' }); invalidate(); },
    onError: (err) => toast({ title: 'Category not deleted', description: errorMessage(err), kind: 'error' }),
    onSettled: () => setPendingDelete(null),
  });

  const requestDelete = (c: Category) => {
    if ((c.productCount ?? 0) > 0) { toast({ title: 'Category still has products', description: `Move or delete the ${c.productCount} product(s) in ${c.name} first.`, kind: 'error' }); return; }
    setPendingDelete(c);
  };

  const current = editing?.mode === 'edit' ? data?.find((c) => c.id === editing.id) : undefined;

  return (
    <div className="space-y-8">
      <AdminPageHeader eyebrow="Catalogue" title="Categories" description="Collections customers browse by room and function. Order them with the display order." actions={<Button icon={<Plus className="h-4 w-4" strokeWidth={1.5} />} onClick={() => { setFormError(null); setEditing({ mode: 'create' }); }} disabled={!!editing}>New category</Button>} />

      {editing && (
        <div className="relative">
          <div className="mb-3 flex items-center justify-between">
            <span className="eyebrow text-accent">{editing.mode === 'create' ? 'New category' : `Editing ${current?.name ?? ''}`}</span>
            <button type="button" onClick={() => { setEditing(null); setFormError(null); }} className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-muted hover:text-ink">Close</button>
          </div>
          <CategoryForm key={editing.mode === 'edit' ? editing.id : 'new'} category={current} existingSlugs={data?.map((c) => c.slug)} saving={save.isPending} error={formError} onCancel={() => { setEditing(null); setFormError(null); }} onSubmit={(v) => save.mutate({ ...v, id: editing.mode === 'edit' ? editing.id : undefined })} />
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : error ? (
        <div className="py-16 text-center text-[13px] text-danger">{errorMessage(error)} <button type="button" onClick={() => void refetch()} className="ml-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink">Try again</button></div>
      ) : !data || data.length === 0 ? (
        <div className="border-t border-line py-20 text-center"><Layers className="mx-auto mb-4 h-6 w-6 text-ink-faint" strokeWidth={1.25} /><h3 className="font-display text-[24px] text-ink">No categories yet</h3><p className="mt-2 text-[13px] text-ink-muted">Create the first one to organise your products.</p><Button className="mt-6" size="sm" onClick={() => setEditing({ mode: 'create' })}>New category</Button></div>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {[...data].sort((a, b) => a.displayOrder - b.displayOrder).map((c) => (
            <li key={c.id} className="grid grid-cols-[56px_1fr_auto] items-center gap-4 py-3 text-[13px] transition-colors hover:bg-surface-2/60 md:grid-cols-[80px_minmax(0,1.4fr)_minmax(0,1fr)_100px_100px_120px_auto]">
              <ImageSmart src={c.imageUrl ?? ''} alt={c.name} className="h-14 w-14 md:h-16 md:w-20" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{c.name}</p>
                <p className="truncate text-[12px] text-ink-muted">{c.description || <span className="italic">No description</span>}</p>
              </div>
              <p className="hidden truncate font-mono text-[12px] text-ink-muted md:block">{c.slug}</p>
              <p className="hidden text-ink-muted md:block"><span className="font-semibold tabular text-ink">{c.productCount ?? 0}</span> products</p>
              <p className="hidden text-ink-muted tabular md:block">Order {c.displayOrder}</p>
              <p className="hidden text-ink-muted tabular md:block">{c.imageUrl ? <Badge tone="success">Image</Badge> : <span className="text-ink-faint">No image</span>}</p>
              <div className="flex items-center gap-0.5">
                <button type="button" onClick={() => { setFormError(null); setEditing({ mode: 'edit', id: c.id }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="flex h-8 w-8 items-center justify-center text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink" aria-label={`Edit ${c.name}`}><Pencil className="h-4 w-4" strokeWidth={1.5} /></button>
                <button type="button" onClick={() => requestDelete(c)} className="flex h-8 w-8 items-center justify-center text-ink-muted transition-colors hover:bg-danger/10 hover:text-danger" aria-label={`Delete ${c.name}`}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog open={!!pendingDelete} title="Delete this category?" description={pendingDelete ? `${pendingDelete.name} will be removed permanently. Products are never deleted with a category.` : undefined} confirmLabel="Delete category" danger loading={remove.isPending} onConfirm={() => pendingDelete && remove.mutate(pendingDelete)} onCancel={() => setPendingDelete(null)} />
      {data && <p className="text-[12px] text-ink-muted">{data.length} categories · last updated {formatDate(new Date().toISOString(), 'short')}</p>}
    </div>
  );
}
