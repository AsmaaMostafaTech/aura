import type { MaterialKey, ZoneKey } from '@shared/types';

export interface ZoneOverride {
  hex?: string;
  material?: MaterialKey;
}

export type ZoneMap = Partial<Record<ZoneKey, ZoneOverride>>;

export interface MaterialPreset {
  hex: string;
  roughness: number;
  metalness: number;
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: string;
  clearcoat?: number;
  clearcoatRoughness?: number;
  transmission?: number;
  thickness?: number;
  ior?: number;
  emissiveIntensity?: number;
}

/** Physical material presets. Colour is applied on top (hex overrides preset hex). */
export const MATERIAL_PRESETS: Record<MaterialKey, MaterialPreset> = {
  boucle: { hex: '#E9E2D4', roughness: 1, metalness: 0, sheen: 0.55, sheenRoughness: 1, sheenColor: '#fff8ec' },
  velvet: { hex: '#B89A7A', roughness: 0.92, metalness: 0, sheen: 1, sheenRoughness: 0.35, sheenColor: '#f1d9bf' },
  linen: { hex: '#D9CFBF', roughness: 0.96, metalness: 0, sheen: 0.35, sheenRoughness: 0.9, sheenColor: '#fff' },
  leather: { hex: '#7A5A3E', roughness: 0.5, metalness: 0, clearcoat: 0.18, clearcoatRoughness: 0.6 },
  wool: { hex: '#D8CDBB', roughness: 1, metalness: 0, sheen: 0.6, sheenRoughness: 1, sheenColor: '#fff' },
  rattan: { hex: '#C9B48A', roughness: 0.9, metalness: 0 },
  oak: { hex: '#C8A97E', roughness: 0.62, metalness: 0 },
  walnut: { hex: '#5B4332', roughness: 0.52, metalness: 0 },
  ash: { hex: '#E3D8C4', roughness: 0.66, metalness: 0 },
  blackMetal: { hex: '#2A2A2A', roughness: 0.42, metalness: 0.7 },
  brass: { hex: '#B08D57', roughness: 0.28, metalness: 1 },
  ceramic: { hex: '#EFE8DC', roughness: 0.32, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.25 },
  marble: { hex: '#E9E4DC', roughness: 0.22, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.2 },
  glass: { hex: '#F6F1E8', roughness: 0.12, metalness: 0, transmission: 0.85, thickness: 0.3, ior: 1.45 },
  paper: { hex: '#F2E9DA', roughness: 0.9, metalness: 0, emissiveIntensity: 0.55 },
};

export const DEFAULT_HEX: Partial<Record<ZoneKey, string>> = {
  upholstery: '#E9E2D4',
  legs: '#5B4332',
  top: '#C8A97E',
  shade: '#F2E9DA',
  body: '#C8A97E',
  linen: '#F2ECE2',
  pot: '#EFE8DC',
  frame: '#C8A97E',
  accent: '#A58B68',
};

export const DEFAULT_MATERIAL: Partial<Record<ZoneKey, MaterialKey>> = {
  upholstery: 'boucle',
  legs: 'walnut',
  top: 'oak',
  shade: 'paper',
  body: 'oak',
  linen: 'linen',
  pot: 'ceramic',
  frame: 'oak',
  accent: 'brass',
};

/** Resolve a zone's override into a physical material config. */
export function resolveZone(zones: ZoneMap | undefined, zone: ZoneKey, overrides?: { hex?: string; material?: MaterialKey }): MaterialPreset {
  const o = zones?.[zone];
  const material = overrides?.material ?? o?.material ?? DEFAULT_MATERIAL[zone] ?? 'oak';
  const preset = MATERIAL_PRESETS[material] ?? MATERIAL_PRESETS.oak;
  const hex = overrides?.hex ?? o?.hex ?? preset.hex ?? DEFAULT_HEX[zone] ?? '#C8A97E';
  return { ...preset, hex };
}

export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 255) + amount));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amount));
  const b = Math.min(255, Math.max(0, (n & 255) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255).toString(16).padStart(2, '0');
  return `${hex}${a}`;
}
