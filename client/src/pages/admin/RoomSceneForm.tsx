import { useEffect, useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from 'lucide-react';
import type { AdminProductRow, ModelKey, RoomItem, RoomPalette, RoomScene } from '@shared/types';
import { MODEL_FOOTPRINT } from '@shared/constants';
import { cn, formatPrice, slugify, uid } from '@/lib/utils';
import { Button, ImageSmart, Input, Select, Textarea } from '@/components/ui';
import { useDebounce } from '@/hooks';
import { adminApi } from '@/services';
import { degToRad, radToDeg } from '@/components/admin/lib';


type ItemDraft = Omit<RoomItem, 'rotation'> & { key: string; rotationDeg: number };

export interface RoomSceneValues {
  name: string; slug: string; tagline: string; description: string; displayOrder: number;
  palette: RoomPalette;
  camera: { position: [number, number, number]; target: [number, number, number]; fov: number };
  items: ItemDraft[];
}

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex colour');
const vec3 = z.tuple([z.number(), z.number(), z.number()]);
export const roomSceneSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'), slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, numbers and hyphens only'),
  tagline: z.string().trim().min(1, 'Tagline is required'), description: z.string().trim().min(10, 'Description is required'), displayOrder: z.number().int().min(0),
  palette: z.object({ floor: hex, floorMaterial: z.enum(['oak', 'walnut', 'ash', 'stone', 'concrete']), wall: hex, wallAccent: hex, trim: hex, rug: hex, ceiling: hex, lighting: z.enum(['day', 'evening', 'night']) }),
  camera: z.object({ position: vec3, target: vec3, fov: z.number().min(10, 'Too narrow').max(120, 'Too wide') }),
  items: z.array(z.object({ label: z.string().trim().min(1, 'Label is required'), position: vec3, scale: vec3 })).min(1, 'Add at least one item'),
});

export function roomToValues(room: RoomScene): RoomSceneValues {
  return {
    name: room.name, slug: room.slug, tagline: room.tagline, description: room.description, displayOrder: room.displayOrder,
    palette: { ...room.palette }, camera: { ...room.camera },
    items: room.items.map((it) => ({ ...it, rotationDeg: radToDeg(it.rotation), key: it.id || uid('item') })),
  };
}

export const emptyRoom = (): RoomSceneValues => ({
  name: '', slug: '', tagline: '', description: '', displayOrder: 0,
  palette: { floor: '#C7A983', floorMaterial: 'oak', wall: '#F1EBE1', wallAccent: '#E6DCCB', trim: '#F7F4EE', rug: '#D9CDBC', ceiling: '#F7F4EE', lighting: 'day' },
  camera: { position: [5.4, 1.7, 7.2], target: [2.9, 0.8, 1.9], fov: 40 },
  items: [],
});

/** Values → API body: degrees become radians, draft keys are dropped. */
export function roomToBody(v: RoomSceneValues) {
  return {
    name: v.name.trim(), slug: v.slug, tagline: v.tagline.trim(), description: v.description.trim(), displayOrder: v.displayOrder, palette: v.palette, camera: v.camera,
    items: v.items.map(({ key: _k, rotationDeg, ...it }) => ({ ...it, rotation: degToRad(rotationDeg) })),
  };
}

const PALETTE_FIELDS: { key: keyof Pick<RoomPalette, 'floor' | 'wall' | 'wallAccent' | 'trim' | 'rug' | 'ceiling'>; label: string }[] = [
  { key: 'floor', label: 'Floor' }, { key: 'wall', label: 'Wall' }, { key: 'wallAccent', label: 'Wall accent' }, { key: 'trim', label: 'Trim' }, { key: 'rug', label: 'Rug' }, { key: 'ceiling', label: 'Ceiling' },
];
const FLOOR_MATERIALS = ['oak', 'walnut', 'ash', 'stone', 'concrete'].map((m) => ({ value: m, label: m[0]!.toUpperCase() + m.slice(1) }));
const LIGHTING = [{ value: 'day', label: 'Day' }, { value: 'evening', label: 'Evening' }, { value: 'night', label: 'Night' }];
const MODEL_OPTIONS = (Object.keys(MODEL_FOOTPRINT) as ModelKey[]).map((k) => ({ value: k, label: MODEL_FOOTPRINT[k].label }));
const cell = 'h-9 w-full border-b border-line-strong bg-transparent px-1 text-[13px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink';

interface RoomSceneFormProps { room?: RoomScene; saving: boolean; onSave: (body: ReturnType<typeof roomToBody>) => Promise<void>; onCancel: () => void }

export function RoomSceneForm({ room, saving, onSave, onCancel }: RoomSceneFormProps) {
  const [v, setV] = useState<RoomSceneValues>(() => (room ? roomToValues(room) : emptyRoom()));
  const [slugTouched, setSlugTouched] = useState(!!room);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const debounced = useDebounce(productQuery, 300);
  const products = useQuery({ queryKey: ['admin', 'products', { q: debounced, pageSize: 48, status: 'all' }], queryFn: () => adminApi.products({ q: debounced || undefined, pageSize: 48, status: 'all' }) });
  useEffect(() => { if (room) setV(roomToValues(room)); }, [room]);

  const set = <K extends keyof RoomSceneValues>(k: K, val: RoomSceneValues[K]) => { setV((s) => ({ ...s, [k]: val })); setErrors((e) => ({ ...e, [k]: '' })); };
  const setPalette = <K extends keyof RoomPalette>(k: K, val: RoomPalette[K]) => set('palette', { ...v.palette, [k]: val });
  const setCamera = (patch: Partial<RoomSceneValues['camera']>) => set('camera', { ...v.camera, ...patch });
  const setVec = (path: 'camera.position' | 'camera.target' | `items.${number}.position` | `items.${number}.scale`, i: number, val: string) => { const n = Number(val); if (!Number.isFinite(n)) return; if (path.startsWith('camera')) setCamera({ [path.split('.')[1] as 'position' | 'target']: v.camera[path.split('.')[1] as 'position' | 'target'].map((x, idx) => (idx === i ? n : x)) as [number, number, number] }); else { const idx = Number(path.split('.')[1]); const key = path.endsWith('position') ? 'position' : 'scale'; set('items', v.items.map((it, j) => (j === idx ? { ...it, [key]: it[key].map((x, k) => (k === i ? n : x)) as [number, number, number] } : it))); } };
  const updateItem = (key: string, patch: Partial<ItemDraft>) => set('items', v.items.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const move = (i: number, dir: -1 | 1) => set('items', (() => { const l = [...v.items]; const j = i + dir; if (j < 0 || j >= l.length) return l; [l[i], l[j]] = [l[j]!, l[i]!]; return l; })());
  const addItem = () => set('items', [...v.items, { key: uid('item'), id: '', productId: null, modelKey: 'sideTable', label: 'Side table', position: [1, 0, 1], rotationDeg: 0, scale: [1, 1, 1], zones: {}, featured: false }]);
  const totalValue = useMemo(() => v.items.reduce((n, it) => n + (products.data?.items.find((p) => p.id === it.productId)?.price ?? 0), 0), [v.items, products.data]);

  const submit = async () => {
    setFormError(null);
    const body = roomToBody(v);
    const result = roomSceneSchema.safeParse(body);
    if (!result.success) {
      const e: Record<string, string> = {};
      for (const issue of result.error.issues) { const k = issue.path.map(String).join('.'); if (!(k in e)) e[k] = issue.message; }
      setErrors(e); setFormError('Please fix the highlighted fields before saving.'); return;
    }
    try { await onSave(body); } catch (err) { setFormError(err instanceof Error ? err.message : 'The room could not be saved.'); }
  };

  const productOptions = (current: string | null) => {
    const list = (products.data?.items ?? []).map((p: AdminProductRow) => ({ value: p.id, label: `${p.name} · ${formatPrice(p.price)}` }));
    return current && !list.some((o) => o.value === current) ? [{ value: current, label: 'Linked product (not in list)' }, ...list] : list;
  };

  return (
    <div className="grid grid-cols-1 gap-12 xl:grid-cols-3">
      <div className="space-y-12 xl:col-span-2">
        {formError && <p role="alert" className="border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">{formError}</p>}

        <Section eyebrow="Scene" title="Room" description="The story customers step into from the explorer.">
          <Input label="Name" required value={v.name} error={errors.name} onChange={(e) => setV((s) => ({ ...s, name: e.target.value, slug: slugTouched ? s.slug : slugify(e.target.value) }))} />
          <Input label="Slug" required value={v.slug} error={errors.slug} hint="/rooms/<slug>" onChange={(e) => { setSlugTouched(true); set('slug', slugify(e.target.value)); }} />
          <Input label="Tagline" required value={v.tagline} error={errors.tagline} onChange={(e) => set('tagline', e.target.value)} />
          <Textarea label="Description" required rows={4} value={v.description} error={errors.description} onChange={(e) => set('description', e.target.value)} />
          <Input label="Display order" type="number" min={0} value={v.displayOrder} onChange={(e) => set('displayOrder', Math.max(0, Math.floor(Number(e.target.value)) || 0))} className="max-w-[200px]" />
        </Section>

        <Section eyebrow="Palette" title="Materials & light" error={errors.palette}>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
            {PALETTE_FIELDS.map((f) => <ColorInput key={f.key} label={f.label} value={v.palette[f.key]} onChange={(c) => setPalette(f.key, c)} />)}
            <Select label="Floor material" value={v.palette.floorMaterial} onChange={(e) => setPalette('floorMaterial', e.target.value as RoomPalette['floorMaterial'])} options={FLOOR_MATERIALS} />
            <Select label="Lighting" value={v.palette.lighting} onChange={(e) => setPalette('lighting', e.target.value as RoomPalette['lighting'])} options={LIGHTING} />
          </div>
        </Section>

        <Section eyebrow="Camera" title="Opening view" error={errors.camera}>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <VecField label="Camera position" hint="x · y · z (metres)" value={v.camera.position} onChange={(i, n) => setVec('camera.position', i, n)} />
            <VecField label="Look-at target" hint="x · y · z (metres)" value={v.camera.target} onChange={(i, n) => setVec('camera.target', i, n)} />
            <Input label="Field of view" type="number" min={10} max={120} value={v.camera.fov} onChange={(e) => setCamera({ fov: Number(e.target.value) })} hint="Degrees · 40–55 feels natural" />
          </div>
        </Section>

        <Section eyebrow="Composition" title="Items" description={`${v.items.length} piece${v.items.length === 1 ? '' : 's'} · ${formatPrice(totalValue)} of linked products`} error={errors.items}>
          <Input label="Filter products" placeholder="Search the catalogue to link a product" value={productQuery} onChange={(e) => setProductQuery(e.target.value)} className="max-w-sm" />
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full min-w-[960px] text-[13px]">
              <thead><tr className="border-b border-line text-left">{['Model', 'Label', 'Product', 'Position x · y · z', 'Rotation °', 'Scale x · y · z', 'Featured', ''].map((h, i) => <th key={i} className="eyebrow whitespace-nowrap px-2 py-3 text-ink-muted">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {v.items.map((it, i) => (
                  <tr key={it.key} className={cn(i === 0 && errors['items'] && 'bg-danger/5')}>
                    <td className="px-2 py-2"><Select aria-label="Model" value={it.modelKey} onChange={(e) => updateItem(it.key, { modelKey: e.target.value as ModelKey })} options={MODEL_OPTIONS} className={cell} /></td>
                    <td className="px-2 py-2"><Input aria-label="Label" value={it.label} onChange={(e) => updateItem(it.key, { label: e.target.value })} className={cell} /></td>
                    <td className="min-w-[200px] px-2 py-2"><Select aria-label="Linked product" value={it.productId ?? ''} onChange={(e) => updateItem(it.key, { productId: e.target.value || null })} options={[{ value: '', label: 'No product (decor)' }, ...productOptions(it.productId)]} className={cell} /></td>
                    <td className="px-2 py-2"><Triple values={it.position} onChange={(k, n) => setVec(`items.${i}.position`, k, n)} /></td>
                    <td className="px-2 py-2"><Input aria-label="Rotation in degrees" type="number" value={it.rotationDeg} onChange={(e) => updateItem(it.key, { rotationDeg: Number(e.target.value) || 0 })} className={cn(cell, 'w-20')} /></td>
                    <td className="px-2 py-2"><Triple values={it.scale} onChange={(k, n) => setVec(`items.${i}.scale`, k, n)} step="0.05" /></td>
                    <td className="px-2 py-2 text-center"><input type="checkbox" aria-label="Featured" checked={!!it.featured} onChange={(e) => updateItem(it.key, { featured: e.target.checked })} className="accent-[var(--accent)]" /></td>
                    <td className="px-2 py-2"><div className="flex items-center gap-0.5">
                      <Btn label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" strokeWidth={1.5} /></Btn>
                      <Btn label="Move down" disabled={i === v.items.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" strokeWidth={1.5} /></Btn>
                      <Btn label="Remove" danger onClick={() => set('items', v.items.filter((x) => x.key !== it.key))}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></Btn>
                    </div></td>
                  </tr>
                ))}
                {v.items.length === 0 && <tr><td colSpan={8} className="px-2 py-10 text-center text-ink-muted">No items yet — add the first piece.</td></tr>}
              </tbody>
            </table>
          </div>
          <Button type="button" variant="outline" size="sm" icon={<Plus className="h-4 w-4" strokeWidth={1.5} />} onClick={addItem}>Add item</Button>
        </Section>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-6">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
          <Button type="button" loading={saving} icon={<Check className="h-4 w-4" strokeWidth={1.5} />} onClick={() => void submit()}>{room ? 'Save room' : 'Create room'}</Button>
        </div>
      </div>

      <aside className="xl:sticky xl:top-24 xl:self-start">
        <div className="eyebrow mb-4 text-accent">Palette preview</div>
        <div className="border border-line bg-surface">
          <div className="relative aspect-[4/3] overflow-hidden" style={{ background: v.palette.wall }}>
            <div className="absolute inset-x-0 top-0 h-[28%]" style={{ background: v.palette.ceiling }} />
            <div className="absolute inset-x-0 bottom-0 h-[32%]" style={{ background: v.palette.floor }} />
            <div className="absolute left-[12%] top-[28%] h-[40%] w-[46%]" style={{ background: v.palette.wallAccent }} />
            <div className="absolute inset-x-[30%] bottom-[18%] h-[10%]" style={{ background: v.palette.rug }} />
            <div className="absolute inset-x-0 bottom-[32%] h-1" style={{ background: v.palette.trim }} />
            {v.items.slice(0, 3).map((it, i) => { const p = products.data?.items.find((x) => x.id === it.productId); return p ? <div key={it.key} className="absolute w-16" style={{ left: `${12 + i * 14}%`, bottom: `${30 - i * 4}%` }}><ImageSmart src={p.image} alt={p.name} className="aspect-[4/5] w-full shadow-paper" /></div> : null; })}
          </div>
          <dl className="grid grid-cols-3 gap-3 p-4 text-[12px]">
            {PALETTE_FIELDS.map((f) => <div key={f.key} className="flex items-center gap-2"><span className="h-3 w-3 shrink-0 border border-black/10" style={{ background: v.palette[f.key] }} /><span className="truncate text-ink-muted">{f.label}</span></div>)}
          </dl>
          <p className="border-t border-line px-4 py-3 text-[12px] text-ink-muted capitalize">{v.palette.floorMaterial} floor · {v.palette.lighting} light · {v.items.filter((i) => i.featured).length} featured</p>
        </div>
      </aside>
    </div>
  );
}


function Section({ eyebrow, title, description, error, children }: { eyebrow: string; title: string; description?: string; error?: string; children: ReactNode }) {
  return <section className="space-y-6 border-t border-line pt-6"><header><div className="eyebrow mb-2 text-accent">{eyebrow}</div><h2 className="font-display text-[26px] leading-tight text-ink">{title}</h2>{description && <p className="mt-1 text-[13px] text-ink-muted">{description}</p>}{error && <p className="mt-2 text-[12px] text-danger" role="alert">{error}</p>}</header><div className="space-y-6">{children}</div></section>;
}
function Btn({ label, danger, children, ...rest }: { label: string; danger?: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-label={label} title={label} {...rest} className={cn('flex h-8 w-8 items-center justify-center text-ink-muted transition-colors hover:bg-surface-2 disabled:opacity-30', danger && 'hover:bg-danger/10 hover:text-danger')}>{children}</button>;
}
function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  return (
    <label className="flex items-center gap-3 border-b border-line-strong py-2">
      <span className="relative h-8 w-8 shrink-0 overflow-hidden border border-line-strong"><input type="color" aria-label={`${label} colour`} value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-10 -translate-x-0.5 -translate-y-0.5 cursor-pointer border-0 bg-transparent p-0" /></span>
      <span className="flex min-w-0 flex-col"><span className="eyebrow text-ink-muted">{label}</span><input aria-label={`${label} hex`} value={value} onChange={(e) => { if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) onChange(e.target.value); }} className="w-full bg-transparent font-mono text-[12px] uppercase text-ink outline-none" /></span>
    </label>
  );
}
function Triple({ values, onChange, step = '0.1' }: { values: [number, number, number]; onChange: (i: number, v: string) => void; step?: string }) {
  return <div className="flex gap-1">{values.map((x, i) => <input key={i} type="number" step={step} aria-label={`Axis ${['x', 'y', 'z'][i]}`} value={x} onChange={(e) => onChange(i, e.target.value)} className={cn(cell, 'w-16 text-right tabular')} />)}</div>;
}
function VecField({ label, hint, value, onChange }: { label: string; hint: string; value: [number, number, number]; onChange: (i: number, v: string) => void }) {
  return <div className="flex flex-col gap-2"><span className="eyebrow text-ink-muted">{label}</span><Triple values={value} onChange={onChange} /><span className="text-[12px] text-ink-muted">{hint}</span></div>;
}
