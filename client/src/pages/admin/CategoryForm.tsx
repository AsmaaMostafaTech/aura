import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Category } from '@shared/types';
import { slugify } from '@/lib/utils';
import { Button, ImageSmart, Input, Textarea } from '@/components/ui';
import { ImageUploader } from '@/components/admin/ImageUploader';

export interface CategoryFormValues { name: string; slug: string; description: string; imageUrl: string | null; displayOrder: number }

interface CategoryFormProps {
  category?: Category;
  /** Existing slugs to warn about duplicates before hitting the API. */
  existingSlugs?: string[];
  saving: boolean;
  error?: string | null;
  onSubmit: (values: CategoryFormValues) => void;
  onCancel: () => void;
}

/** Inline category editor — slug follows the name until it is edited by hand. */
export function CategoryForm({ category, existingSlugs = [], saving, error, onSubmit, onCancel }: CategoryFormProps) {
  const [values, setValues] = useState<CategoryFormValues>({ name: category?.name ?? '', slug: category?.slug ?? '', description: category?.description ?? '', imageUrl: category?.imageUrl ?? null, displayOrder: category?.displayOrder ?? 0 });
  const [slugTouched, setSlugTouched] = useState(!!category);
  const [submitted, setSubmitted] = useState(false);
  const slugTaken = values.slug !== category?.slug && existingSlugs.includes(values.slug);
  const invalid = values.name.trim().length < 2 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.slug) || slugTaken;

  useEffect(() => { if (category) setValues({ name: category.name, slug: category.slug, description: category.description, imageUrl: category.imageUrl, displayOrder: category.displayOrder }); }, [category]);

  return (
    <form
      noValidate
      onSubmit={(e) => { e.preventDefault(); setSubmitted(true); if (invalid) return; onSubmit({ ...values, name: values.name.trim(), slug: values.slug, description: values.description.trim() }); }}
      className="grid grid-cols-1 gap-6 border border-line bg-surface p-6 md:grid-cols-[1fr_220px]"
    >
      <div className="space-y-5">
        <Input label="Name" required value={values.name} onChange={(e) => setValues((v) => ({ ...v, name: e.target.value, slug: slugTouched ? v.slug : slugify(e.target.value) }))} error={submitted && values.name.trim().length < 2 ? 'Name is required' : undefined} />
        <Input label="Slug" required value={values.slug} onChange={(e) => { setSlugTouched(true); setValues((v) => ({ ...v, slug: slugify(e.target.value) })); }} hint="Used in store URLs: /shop?category=<slug>" error={submitted ? (slugTaken ? 'Another category already uses this slug' : !values.slug ? 'Slug is required' : undefined) : undefined} />
        <Textarea label="Description" rows={3} value={values.description} onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))} />
        <Input label="Display order" type="number" min="0" value={values.displayOrder} onChange={(e) => setValues((v) => ({ ...v, displayOrder: Math.max(0, Math.floor(Number(e.target.value)) || 0) }))} hint="Lower numbers sort first." />
      </div>
      <div className="space-y-4">
        {values.imageUrl ? (
          <div className="relative aspect-[4/3] overflow-hidden border border-line">
            <ImageSmart src={values.imageUrl} alt={values.name || 'Category'} className="h-full w-full" />
            <button type="button" aria-label="Remove image" onClick={() => setValues((v) => ({ ...v, imageUrl: null }))} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center bg-ink text-canvas"><X className="h-3.5 w-3.5" strokeWidth={1.5} /></button>
          </div>
        ) : (
          <ImageUploader compact label="Image" onUploaded={(url) => setValues((v) => ({ ...v, imageUrl: url }))} />
        )}
        <Input label="Image URL" value={values.imageUrl ?? ''} onChange={(e) => setValues((v) => ({ ...v, imageUrl: e.target.value.trim() || null }))} placeholder="https://…" />
      </div>
      {error && <p role="alert" className="text-[12px] text-danger md:col-span-2">{error}</p>}
      <div className="flex items-center justify-end gap-3 md:col-span-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" loading={saving} icon={<Check className="h-4 w-4" strokeWidth={1.5} />}>{category ? 'Save category' : 'Create category'}</Button>
      </div>
    </form>
  );
}
