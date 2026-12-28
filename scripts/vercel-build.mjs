import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

execSync('npm run build -w client', { stdio: 'inherit' });

const root = process.cwd();
const seedImagesDir = path.join(root, 'server', 'seed', 'images');
const catalogPath = path.join(root, 'server', 'seed', 'data', 'catalog.json');
const destDir = path.join(root, 'client', 'dist', 'uploads', 'seed');

fs.mkdirSync(destDir, { recursive: true });

if (fs.existsSync(seedImagesDir)) {
  const available = fs.readdirSync(seedImagesDir).filter((f) => f.endsWith('.jpg'));
  for (const file of available) {
    fs.copyFileSync(path.join(seedImagesDir, file), path.join(destDir, file));
  }

  const fallback = available.includes('sideboard-01.jpg') ? 'sideboard-01.jpg' : available[0];
  if (fallback && fs.existsSync(catalogPath)) {
    const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    const usedKeys = new Set();
    for (const p of catalog.products ?? []) {
      for (const img of p.images ?? []) usedKeys.add(img.key);
    }
    for (const c of [...(catalog.categories ?? []), ...(catalog.collections ?? [])]) {
      if (c.image) usedKeys.add(c.image);
    }
    for (const key of usedKeys) {
      const target = path.join(destDir, `${key}.jpg`);
      if (!fs.existsSync(target)) {
        fs.copyFileSync(path.join(seedImagesDir, fallback), target);
      }
    }
  }
  console.log(`[build:vercel] Copied ${available.length} seed images to client/dist/uploads/seed`);
}
