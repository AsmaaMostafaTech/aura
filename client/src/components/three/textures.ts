import * as THREE from 'three';

const cache = new Map<string, THREE.Texture>();

/** Procedural wood plank texture tinted to a floor colour. */
export function woodTexture(baseHex: string, planks = 8, seed = 7): THREE.Texture {
  const key = `wood-${baseHex}-${planks}-${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  let s = seed;
  const rand = () => {
    s = (s * 16807 + 11) % 2147483647;
    return (s % 10000) / 10000;
  };
  const plankH = size / planks;
  const w = size / 3;
  for (let i = 0; i < planks; i++) {
    const offset = Math.floor(rand() * 3) * w;
    for (let j = -2; j < 4; j++) {
      const x = offset + j * w;
      const tint = (rand() - 0.5) * 0.16;
      const col = base.clone().offsetHSL(0, 0, tint);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(x, i * plankH, w - 2, plankH - 1);
      // grain
      ctx.strokeStyle = `rgba(0,0,0,${0.05 + rand() * 0.06})`;
      ctx.lineWidth = 1;
      for (let g = 0; g < 7; g++) {
        ctx.beginPath();
        const gy = i * plankH + rand() * plankH;
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x + w * 0.3, gy + (rand() - 0.5) * 6, x + w * 0.6, gy + (rand() - 0.5) * 6, x + w, gy + (rand() - 0.5) * 4);
        ctx.stroke();
      }
    }
    // seam
    ctx.fillStyle = 'rgba(40,28,18,0.35)';
    ctx.fillRect(0, i * plankH - 1, size, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}

/** Honed marble with soft veins. */
export function marbleTexture(hex = '#E9E4DC', seed = 3): THREE.Texture {
  const key = `marble-${hex}-${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, size, size);
  let s = seed;
  const rand = () => {
    s = (s * 16807 + 13) % 2147483647;
    return (s % 10000) / 10000;
  };
  for (let v = 0; v < 14; v++) {
    ctx.strokeStyle = `rgba(120,110,100,${0.06 + rand() * 0.1})`;
    ctx.lineWidth = 0.6 + rand() * 1.4;
    ctx.beginPath();
    let x = rand() * size;
    let y = rand() * size;
    ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (rand() - 0.3) * 120;
      y += (rand() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/** Subtle woven texture used for rugs. */
export function weaveTexture(hex: string): THREE.Texture {
  const key = `weave-${hex}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(0,0,0,0.035)';
  for (let i = 0; i < size; i += 6) {
    ctx.fillRect(0, i, size, 1);
    ctx.fillRect(i, 0, 1, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function supportsWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}
