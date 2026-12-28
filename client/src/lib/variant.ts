import type { MaterialKey, ProductDetail, ProductOption, ProductOptionValue, ZoneKey } from '@shared/types';

export type Selection = Record<string, string>; // optionId -> valueId

export function defaultSelection(product: Pick<ProductDetail, 'options'>): Selection {
  const sel: Selection = {};
  for (const o of product.options) {
    const def = o.values.find((v) => v.isDefault) ?? o.values[0];
    if (def) sel[o.id] = def.id;
  }
  return sel;
}

export function selectedValues(product: Pick<ProductDetail, 'options'>, selection: Selection): { option: ProductOption; value: ProductOptionValue }[] {
  return product.options.map((option) => ({ option, value: option.values.find((v) => v.id === selection[option.id]) ?? option.values.find((v) => v.isDefault) ?? option.values[0] })).filter((x) => x.value);
}

export function resolveVariant(product: Pick<ProductDetail, 'price' | 'sku' | 'stock' | 'options'>, selection: Selection) {
  const picked = selectedValues(product, selection);
  const priceDelta = picked.reduce((n, { value }) => n + value.priceDelta, 0);
  const outOfStock = product.stock <= 0 || picked.some(({ value }) => value.stock !== null && value.stock <= 0);
  return {
    price: product.price + priceDelta,
    sku: product.sku + picked.map(({ value }) => `-${value.skuSuffix}`).join(''),
    outOfStock,
    options: picked.map(({ option, value }) => ({ optionId: option.id, valueId: value.id, name: option.name, value: value.label, priceDelta: value.priceDelta })),
    /** 3D material overrides derived from the selection */
    zones: picked.reduce<Partial<Record<ZoneKey, { hex?: string; material?: MaterialKey }>>>((acc, { option, value }) => {
      const prev = acc[option.zone] ?? {};
      acc[option.zone] = { hex: value.hex ?? prev.hex, material: value.material ?? prev.material };
      return acc;
    }, {}),
    scale: picked.reduce<[number, number, number]>((acc, { value }) => (value.scale ? ([acc[0] * value.scale[0], acc[1] * value.scale[1], acc[2] * value.scale[2]]) : acc), [1, 1, 1]),
  };
}
