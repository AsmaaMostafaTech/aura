import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, Check, Plus, Trash2, X } from 'lucide-react';
import type { Category, MaterialKey, ProductDetail, ZoneKey } from '@shared/types';
import { MATERIALS, ZONE_LABELS } from '@shared/constants';
import { cn, formatPrice, uid } from '@/lib/utils';
import { Button, Checkbox, ImageSmart, Input, Select, Textarea } from '@/components/ui';
import { ApiError } from '@/services';
import { dollarsInput, errorMessage, toCents } from '@/components/admin/lib';
import { ImageUploader } from '@/components/admin/ImageUploader';
import { emptyScalarValues, MATERIAL_KEYS, MODEL_KEYS, productPayloadSchema, productToPayload, productScalarSchema, scalarFromProduct, type ProductImageInput, type ProductOptionInput, type ProductPayload, type ProductScalarValues, type ProductOptionValueInput } from '@/components/admin/productSchema';

type ValueDraft = ProductOptionValueInput & { key: string };
type OptionDraft = Omit<ProductOptionInput, 'values'> & { key: string; values: ValueDraft[] };
type ImageDraft = ProductImageInput & { key: string };
type Pair = { label: string; value: string };

interface ProductFormProps {
  product?: ProductDetail;
  categories: Category[];
  saving: boolean;
  onSave: (payload: ProductPayload) => Promise<void>;
  onCancel: () => void;
}

const cell = 'h-9 w-full border-b border-line-strong bg-transparent px-1 text-[13px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink disabled:opacity-50';
const KINDS: { value: OptionDraft['kind']; label: string }[] = [{ value: 'material', label: 'Material' }, { value: 'color', label: 'Colour' }, { value: 'finish', label: 'Finish' }, { value: 'size', label: 'Size' }];
const ZONES = (Object.keys(ZONE_LABELS) as ZoneKey[]).map((z) => ({ value: z, label: ZONE_LABELS[z] }));
const hexOrNull = (s: string | null | undefined) => (s && /^#[0-9a-fA-F]{6}$/.test(s) ? s : null);
const move = <T,>(list: T[], from: number, to: number) => { const next = [...list]; const [it] = next.splice(from, 1); if (it !== undefined) next.splice(Math.max(0, Math.min(list.length - 1, to)), 0, it); return next; };
const num = (s: string) => (s.trim() === '' ? Number.NaN : Number(s));

function draftsFrom(product: ProductDetail): OptionDraft[] {
  return productToPayload(product).options.map((o) => ({ ...o, key: o.id ?? uid('opt'), values: o.values.map((v) => ({ ...v, key: v.id ?? uid('val') })) }));
}

export function ProductForm({ product, categories, saving, onSave, onCancel }: ProductFormProps) {
  const form = useForm<ProductScalarValues>({ resolver: zodResolver(productScalarSchema), defaultValues: product ? scalarFromProduct(product) : emptyScalarValues });
  const { register, handleSubmit, setError, watch, formState: { errors } } = form;
  const live = watch();
  const [materials, setMaterials] = useState<MaterialKey[]>(() => (product?.materials ?? []).filter((m): m is MaterialKey => (MATERIAL_KEYS as readonly string[]).includes(m)));
  const [images, setImages] = useState<ImageDraft[]>(() => productToPayload(product ?? stubProduct()).images.map((i) => ({ ...i, key: i.id ?? uid('img') })));
  const [options, setOptions] = useState<OptionDraft[]>(() => draftsFrom(product ?? stubProduct()));
  const [dimensions, setDimensions] = useState<Pair[]>(() => productToPayload(product ?? stubProduct()).dimensions);
  const [details, setDetails] = useState<Pair[]>(() => productToPayload(product ?? stubProduct()).details);
  const [urlDraft, setUrlDraft] = useState('');
  const [editorErrors, setEditorErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const category = categories.find((c) => c.id === live.categoryId);
  const firstImage = images[0];
  const swatches = options.filter((o) => o.kind === 'color').flatMap((o) => o.values.map((v) => v.hex).filter((h): h is string => !!h)).slice(0, 6);

  const updateOption = (key: string, patch: Partial<OptionDraft>) => setOptions((list) => list.map((o) => (o.key === key ? { ...o, ...patch } : o)));
  const updateValue = (oKey: string, vKey: string, patch: Partial<ValueDraft>) => setOptions((list) => list.map((o) => (o.key === oKey ? { ...o, values: o.values.map((v) => (v.key === vKey ? { ...v, ...patch } : v)) } : o)));
  const addValue = (oKey: string) => setOptions((list) => list.map((o) => (o.key === oKey ? { ...o, values: [...o.values, { key: uid('val'), label: '', hex: null, material: null, priceDelta: 0, skuSuffix: '', stock: null, isDefault: o.values.length === 0, scale: null }] } : o)));
  const removeValue = (oKey: string, vKey: string) => setOptions((list) => list.map((o) => { if (o.key !== oKey) return o; const values = o.values.filter((v) => v.key !== vKey); const hasDefault = values.some((v) => v.isDefault); return { ...o, values: hasDefault ? values : values.map((v, i) => ({ ...v, isDefault: i === 0 })) }; }));
  const addOption = () => setOptions((list) => [...list, { key: uid('opt'), name: '', kind: 'material', zone: 'upholstery', displayOrder: list.length, values: [] }]);
  const toggleMaterial = (m: MaterialKey) => setMaterials((list) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]));
  const updPair = (setter: (f: (l: Pair[]) => Pair[]) => void, i: number, patch: Partial<Pair>) => setter((l) => l.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  const rmPair = (setter: (f: (l: Pair[]) => Pair[]) => void, i: number) => setter((l) => l.filter((_, idx) => idx !== i));

  const submit = handleSubmit(async (scalar) => {
    setFormError(null);
    setEditorErrors({});
    const payload: ProductPayload = {
      ...scalar,
      price: toCents(scalar.price),
      compareAtPrice: scalar.compareAtPrice ? toCents(scalar.compareAtPrice) : null,
      materials,
      images: images.map((img, i) => ({ ...img, alt: img.alt.trim(), displayOrder: i })),
      options: options.map((o, i) => {
        const values = o.values.map((v) => ({ ...v, hex: hexOrNull(v.hex), label: v.label.trim(), skuSuffix: v.skuSuffix.trim() || v.label.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 12) }));
        return { ...o, name: o.name.trim(), displayOrder: i, values: values.some((v) => v.isDefault) ? values : values.map((v, idx) => ({ ...v, isDefault: idx === 0 })) };
      }),
      dimensions: dimensions.filter((d) => d.label.trim() || d.value.trim()),
      details: details.filter((d) => d.label.trim() || d.value.trim()),
    };
    const result = productPayloadSchema.safeParse(payload);
    if (!result.success) {
      const editors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const path = issue.path.map(String);
        const root = path[0];
        if (root && root in emptyScalarValues) setError(root as keyof ProductScalarValues, { message: issue.message });
        else if (root && !(root in editors)) editors[root] = issue.message;
      }
      setEditorErrors(editors);
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }
    try {
      await onSave(payload);
    } catch (err) {
      if (err instanceof ApiError && err.details) {
        for (const [field, message] of Object.entries(err.details)) {
          if (field in emptyScalarValues) setError(field as keyof ProductScalarValues, { message });
          else setEditorErrors((e) => ({ ...e, [field]: message }));
        }
        setFormError(err.message);
      } else {
        setFormError(errorMessage(err, 'The product could not be saved.'));
      }
    }
  });

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="grid grid-cols-1 gap-10 xl:grid-cols-3">
      <div className="space-y-12 xl:col-span-2">
        {formError && <p role="alert" className="border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">{formError}</p>}

        <Section eyebrow="Basics" title="Identity" description="How the piece is named and where it lives in the catalogue.">
          <Input label="Name" required error={errors.name?.message} {...register('name')} />
          <Input label="Tagline" required error={errors.tagline?.message} hint="One sentence shown under the name on cards." {...register('tagline')} />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Input label="Slug" required error={errors.slug?.message} hint="Used in the store URL: /product/<slug>" {...register('slug')} />
            <Input label="SKU" required error={errors.sku?.message} {...register('sku')} />
          </div>
          <Textarea label="Description" required error={errors.description?.message} rows={6} {...register('description')} />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Select label="Category" required placeholder="Choose a category" error={errors.categoryId?.message} options={categories.map((c) => ({ value: c.id, label: c.name }))} {...register('categoryId')} />
            <Select label="3D model" required hint="Procedural model used by the explorer and planner." error={errors.modelKey?.message} options={MODEL_KEYS.map((k) => ({ value: k, label: k }))} {...register('modelKey')} />
            <Select label="Style" error={errors.style?.message} options={STYLE_OPTS} {...register('style')} />
            <Select label="Room" error={errors.room?.message} options={ROOM_OPTS} {...register('room')} />
          </div>
          <ChipField label="Materials" hint="Pick every material used in the piece." error={editorErrors.materials}>
            {MATERIALS.map((m) => { const on = materials.includes(m.key); return <button key={m.key} type="button" aria-pressed={on} onClick={() => toggleMaterial(m.key)} className={cn('inline-flex h-9 items-center rounded-full border px-4 text-[12px] font-semibold transition-colors', on ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-muted hover:border-line-strong hover:text-ink')}>{m.label}</button>; })}
          </ChipField>
        </Section>

        <Section eyebrow="Merchandising" title="Pricing & availability">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <Input label="Price (USD)" type="number" step="0.01" min="0" required error={errors.price?.message} leading={<span className="text-[12px] text-ink-muted">$</span>} {...register('price', { valueAsNumber: true })} />
            <Input label="Compare-at price (USD)" type="number" step="0.01" min="0" hint="Optional. Shown struck through." error={errors.compareAtPrice?.message} leading={<span className="text-[12px] text-ink-muted">$</span>} {...register('compareAtPrice', { setValueAs: (v: unknown) => (v === '' || v == null ? null : Number(v)) })} />
            <Input label="Trending rank" type="number" min="1" hint="Optional. 1 is the top trending piece." error={errors.trendingRank?.message} {...register('trendingRank', { setValueAs: (v: unknown) => (v === '' || v == null ? null : Number(v)) })} />
            <Input label="Stock" type="number" min="0" required error={errors.stock?.message} {...register('stock', { valueAsNumber: true })} />
            <Input label="Low-stock threshold" type="number" min="0" required error={errors.lowStockThreshold?.message} {...register('lowStockThreshold', { valueAsNumber: true })} />
            <div className="flex flex-col gap-3 pb-2">
              <Checkbox label="Active — visible in the store" {...register('isActive')} />
              <Checkbox label="Featured on the home page" {...register('isFeatured')} />
            </div>
          </div>
        </Section>

        <Section eyebrow="Media" title="Images" description="The first image is the primary shot used on cards and in search." error={editorErrors.images}>
          <ol className="space-y-3">
            {images.map((img, i) => (
              <li key={img.key} className="flex items-center gap-3 border-b border-line pb-3">
                <ImageSmart src={img.url} alt={img.alt} className="h-16 w-14 shrink-0" />
                <div className="min-w-0 flex-1">
                  <Input aria-label="Image URL" value={img.url} onChange={(e) => setImages((l) => l.map((x) => (x.key === img.key ? { ...x, url: e.target.value } : x)))} placeholder="https://…" className={cell} />
                  <Input aria-label="Alt text" value={img.alt} onChange={(e) => setImages((l) => l.map((x) => (x.key === img.key ? { ...x, alt: e.target.value } : x)))} placeholder="Alt text" className={cn(cell, 'mt-1')} />
                </div>
                {i === 0 && <span className="eyebrow text-accent">Primary</span>}
                <div className="flex items-center gap-0.5">
                  <IconBtn label="Move up" disabled={i === 0} onClick={() => setImages((l) => move(l, i, i - 1))}><ArrowUp className="h-4 w-4" strokeWidth={1.5} /></IconBtn>
                  <IconBtn label="Move down" disabled={i === images.length - 1} onClick={() => setImages((l) => move(l, i, i + 1))}><ArrowDown className="h-4 w-4" strokeWidth={1.5} /></IconBtn>
                  <IconBtn label="Remove" danger onClick={() => setImages((l) => l.filter((x) => x.key !== img.key))}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></IconBtn>
                </div>
              </li>
            ))}
          </ol>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <ImageUploader multiple label="Upload" onUploaded={(url) => setImages((l) => [...l, { key: uid('img'), url, alt: live.name ?? '', displayOrder: l.length }])} />
            <div className="flex flex-col gap-3">
              <span className="eyebrow text-ink-muted">Add from URL</span>
              <form onSubmit={(e) => { e.preventDefault(); if (urlDraft.trim()) { setImages((l) => [...l, { key: uid('img'), url: urlDraft.trim(), alt: live.name ?? '', displayOrder: l.length }]); setUrlDraft(''); } }} className="flex items-end gap-2">
                <Input aria-label="Image URL" value={urlDraft} onChange={(e) => setUrlDraft(e.target.value)} placeholder="https://…" className={cell} />
                <Button type="submit" variant="outline" size="sm" disabled={!urlDraft.trim()}>Add</Button>
              </form>
            </div>
          </div>
        </Section>

        <Section eyebrow="Variants" title="Options" description="Groups of values a customer picks — upholstery, colour, finish, size. Mark one value as default." error={editorErrors.options}>
          <div className="space-y-6">
            {options.map((o, oi) => (
              <fieldset key={o.key} className="border border-line p-4">
                <legend className="px-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Option {oi + 1}</legend>
                <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[1fr_150px_170px_auto]">
                  <Input aria-label="Option name" value={o.name} onChange={(e) => updateOption(o.key, { name: e.target.value })} placeholder="Option name (e.g. Upholstery)" className={cell} />
                  <Select aria-label="Kind" value={o.kind} onChange={(e) => updateOption(o.key, { kind: e.target.value as OptionDraft['kind'] })} options={KINDS} className={cell} />
                  <Select aria-label="Zone" value={o.zone} onChange={(e) => updateOption(o.key, { zone: e.target.value as ZoneKey })} options={ZONES} className={cell} />
                  <div className="flex items-center gap-0.5 pb-1">
                    <IconBtn label="Move up" disabled={oi === 0} onClick={() => setOptions((l) => move(l, oi, oi - 1))}><ArrowUp className="h-4 w-4" strokeWidth={1.5} /></IconBtn>
                    <IconBtn label="Move down" disabled={oi === options.length - 1} onClick={() => setOptions((l) => move(l, oi, oi + 1))}><ArrowDown className="h-4 w-4" strokeWidth={1.5} /></IconBtn>
                    <IconBtn label="Remove option" danger onClick={() => setOptions((l) => l.filter((x) => x.key !== o.key))}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></IconBtn>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-[1.2fr_150px_140px_90px_80px_auto_auto] items-end gap-2 border-b border-line pb-2 text-[11px] uppercase tracking-[0.14em] text-ink-faint">
                  <span>Value</span><span>Swatch</span><span>Material</span><span className="text-right">Price Δ ($)</span><span className="text-right">Stock</span><span>Default</span><span />
                </div>
                {o.values.map((v) => (
                  <div key={v.key} className="grid grid-cols-[1.2fr_150px_140px_90px_80px_auto_auto] items-end gap-2 border-b border-line py-2">
                    <Input aria-label="Value label" value={v.label} onChange={(e) => updateValue(o.key, v.key, { label: e.target.value })} placeholder="Label" className={cell} />
                    <ColorField value={v.hex} onChange={(hex) => updateValue(o.key, v.key, { hex })} disabled={o.kind === 'size'} />
                    <Select aria-label="Material" value={v.material ?? ''} onChange={(e) => updateValue(o.key, v.key, { material: (e.target.value || null) as MaterialKey | null })} options={[{ value: '', label: '—' }, ...MATERIALS.map((m) => ({ value: m.key, label: m.label }))]} className={cell} disabled={o.kind === 'size'} />
                    <Input aria-label="Price delta" type="number" step="0.01" value={dollarsInput(v.priceDelta)} onChange={(e) => updateValue(o.key, v.key, { priceDelta: Number.isNaN(num(e.target.value)) ? 0 : toCents(num(e.target.value)) })} className={cn(cell, 'text-right')} />
                    <Input aria-label="Stock" type="number" min="0" value={v.stock ?? ''} onChange={(e) => updateValue(o.key, v.key, { stock: e.target.value === '' ? null : Math.max(0, Math.floor(num(e.target.value)) || 0) })} placeholder="∞" className={cn(cell, 'text-right')} />
                    <label className="flex h-9 items-center justify-center" title="Default value"><input type="radio" name={`default-${o.key}`} checked={v.isDefault} onChange={() => setOptions((l) => l.map((x) => (x.key === o.key ? { ...x, values: x.values.map((y) => ({ ...y, isDefault: y.key === v.key })) } : x)))} className="accent-[var(--accent)]" /></label>
                    <IconBtn label="Remove value" danger onClick={() => removeValue(o.key, v.key)}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></IconBtn>
                  </div>
                ))}
                <Button type="button" variant="ghost" size="sm" className="mt-3" icon={<Plus className="h-4 w-4" strokeWidth={1.5} />} onClick={() => addValue(o.key)}>Add value</Button>
              </fieldset>
            ))}
            <Button type="button" variant="outline" size="sm" icon={<Plus className="h-4 w-4" strokeWidth={1.5} />} onClick={addOption}>Add option group</Button>
          </div>
        </Section>

        <div className="grid grid-cols-1 gap-12 md:grid-cols-2">
          <PairEditor eyebrow="Specifications" title="Dimensions" pairs={dimensions} onChange={setDimensions} onUpdate={(i, p) => updPair(setDimensions, i, p)} onRemove={(i) => rmPair(setDimensions, i)} onAdd={() => setDimensions((l) => [...l, { label: '', value: '' }])} placeholders={['W × D × H', 'cm']} />
          <PairEditor eyebrow="Details" title="Details" pairs={details} onChange={setDetails} onUpdate={(i, p) => updPair(setDetails, i, p)} onRemove={(i) => rmPair(setDetails, i)} onAdd={() => setDetails((l) => [...l, { label: '', value: '' }])} placeholders={['Label', 'Value']} />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-6">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
          <Button type="submit" loading={saving} icon={<Check className="h-4 w-4" strokeWidth={1.5} />}>{product ? 'Save product' : 'Create product'}</Button>
        </div>
      </div>

      <aside className="xl:sticky xl:top-24 xl:self-start">
        <div className="eyebrow mb-4 text-accent">Live preview</div>
        <div className="border border-line bg-surface">
          <ImageSmart src={firstImage?.url ?? ''} alt={firstImage?.alt || live.name || 'Product'} className="aspect-[4/5] w-full" />
          <div className="p-5">
            <div className="eyebrow text-ink-muted">{category?.name ?? 'Category'}</div>
            <h3 className="mt-1 font-display text-[24px] leading-tight text-ink">{live.name || 'Product name'}</h3>
            <p className="mt-1 text-[13px] text-ink-muted">{live.tagline || 'Tagline'}</p>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-[18px] font-semibold tabular text-ink">{Number.isFinite(live.price) ? formatPrice(toCents(live.price)) : '$—'}</span>
              {live.compareAtPrice ? <span className="text-[13px] text-ink-faint line-through tabular">{formatPrice(toCents(live.compareAtPrice))}</span> : null}
            </div>
            {swatches.length > 0 && <div className="mt-3 flex gap-1.5">{swatches.map((h, i) => <span key={`${h}-${i}`} className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ background: h }} />)}</div>}
            <div className="mt-4 flex flex-wrap gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em]">
              <span className={cn('border px-2 py-[3px]', live.isActive ? 'border-success/30 bg-success/10 text-success' : 'border-line text-ink-muted')}>{live.isActive ? 'Active' : 'Inactive'}</span>
              {live.isFeatured && <span className="border border-accent/40 bg-accent/10 px-2 py-[3px] text-accent">Featured</span>}
              <span className={cn('border px-2 py-[3px]', live.stock > 0 ? 'border-line text-ink-muted' : 'border-danger/30 bg-danger/10 text-danger')}>{live.stock > 0 ? `${live.stock} in stock` : 'Sold out'}</span>
            </div>
            <p className="mt-4 text-[12px] text-ink-faint">{images.length} image{images.length === 1 ? '' : 's'} · {options.length} option{options.length === 1 ? '' : 's'}</p>
          </div>
        </div>
      </aside>
    </form>
  );
}

const STYLE_OPTS: { value: string; label: string }[] = [['modern', 'Modern'], ['scandinavian', 'Scandinavian'], ['midCentury', 'Mid-Century'], ['minimalist', 'Minimalist'], ['japandi', 'Japandi'], ['industrial', 'Industrial'], ['bohemian', 'Bohemian']].map(([value, label]) => ({ value, label }));
const ROOM_OPTS: { value: string; label: string }[] = [['living', 'Living Room'], ['bedroom', 'Bedroom'], ['dining', 'Dining Room'], ['office', 'Home Office'], ['any', 'Any Room']].map(([value, label]) => ({ value, label }));

/** A minimal ProductDetail used only to seed empty editors for new products. */
function stubProduct(): ProductDetail {
  return { id: '', name: '', slug: '', tagline: '', description: '', details: [], dimensions: [], style: 'modern', room: 'living', materials: [], modelKey: 'sofa', categoryId: '', category: { id: '', name: '', slug: '' }, collections: [], price: 0, compareAtPrice: null, sku: '', stock: 0, lowStockThreshold: 5, isActive: false, isFeatured: false, trendingRank: null, ratingAverage: 0, ratingCount: 0, images: [], options: [], createdAt: '', updatedAt: '' };
}

function Section({ eyebrow, title, description, error, children }: { eyebrow: string; title: string; description?: string; error?: string; children: ReactNode }) {
  return (
    <section className="space-y-6 border-t border-line pt-6">
      <header><div className="eyebrow mb-2 text-accent">{eyebrow}</div><h2 className="font-display text-[26px] leading-tight text-ink">{title}</h2>{description && <p className="mt-1 text-[13px] text-ink-muted">{description}</p>}{error && <p className="mt-2 text-[12px] text-danger" role="alert">{error}</p>}</header>
      <div className="space-y-6">{children}</div>
    </section>
  );
}

function ChipField({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return <div className="flex flex-col gap-2"><span className="eyebrow text-ink-muted">{label}</span><div className="flex flex-wrap gap-2">{children}</div>{error ? <p className="text-[12px] text-danger" role="alert">{error}</p> : hint ? <p className="text-[12px] text-ink-muted">{hint}</p> : null}</div>;
}

function IconBtn({ label, danger, children, ...rest }: { label: string; danger?: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-label={label} title={label} {...rest} className={cn('flex h-8 w-8 items-center justify-center text-ink-muted transition-colors hover:bg-surface-2 disabled:opacity-30 disabled:hover:bg-transparent', danger && 'hover:bg-danger/10 hover:text-danger')}>{children}</button>;
}

function ColorField({ value, onChange, disabled }: { value: string | null; onChange: (hex: string | null) => void; disabled?: boolean }) {
  return (
    <div className="flex h-9 items-center gap-2 border-b border-line-strong px-1 disabled:opacity-50" aria-disabled={disabled}>
      <input type="color" aria-label="Swatch colour" value={value ?? '#c9bba8'} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0" />
      <input type="text" aria-label="Hex" value={value ?? ''} disabled={disabled} placeholder="#C9BBA8" onChange={(e) => onChange(hexOrNull(e.target.value) ?? (e.target.value === '' ? null : e.target.value))} className="w-full bg-transparent text-[12px] uppercase text-ink outline-none placeholder:text-ink-faint" />
      {value && <button type="button" aria-label="Clear colour" disabled={disabled} onClick={() => onChange(null)} className="text-ink-muted hover:text-ink"><X className="h-3.5 w-3.5" strokeWidth={1.5} /></button>}
    </div>
  );
}

function PairEditor({ eyebrow, title, pairs, onUpdate, onRemove, onAdd, placeholders }: { eyebrow: string; title: string; pairs: Pair[]; onChange: (f: (l: Pair[]) => Pair[]) => void; onUpdate: (i: number, p: Partial<Pair>) => void; onRemove: (i: number) => void; onAdd: () => void; placeholders: [string, string] }) {
  return (
    <section className="space-y-4 border-t border-line pt-6">
      <header><div className="eyebrow mb-2 text-accent">{eyebrow}</div><h2 className="font-display text-[26px] leading-tight text-ink">{title}</h2></header>
      {pairs.map((p, i) => (
        <div key={i} className="flex items-end gap-2">
          <Input aria-label={`${title} label`} value={p.label} placeholder={placeholders[0]} onChange={(e) => onUpdate(i, { label: e.target.value })} className={cell} />
          <Input aria-label={`${title} value`} value={p.value} placeholder={placeholders[1]} onChange={(e) => onUpdate(i, { value: e.target.value })} className={cell} />
          <IconBtn label="Remove" danger onClick={() => onRemove(i)}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></IconBtn>
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" icon={<Plus className="h-4 w-4" strokeWidth={1.5} />} onClick={onAdd}>Add row</Button>
    </section>
  );
}
