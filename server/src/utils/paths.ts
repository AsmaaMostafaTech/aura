import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Locates the `server/` workspace root regardless of whether the code runs
 * from `src/` (tsx) or from the bundled `dist/index.js` (esbuild).
 */
function findServerRoot(start: string): string {
  let dir = start;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const pkgPath = path.join(dir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { name?: string };
        if (pkg.name === '@aura/server') return dir;
      } catch {
        /* not a readable package.json – keep walking */
      }
    }
    const nestedServerPkg = path.join(dir, 'server', 'package.json');
    if (fs.existsSync(nestedServerPkg)) return path.join(dir, 'server');
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  const cwdServer = path.join(process.cwd(), 'server');
  if (fs.existsSync(path.join(cwdServer, 'package.json'))) return cwdServer;
  return process.cwd();
}

const startDir =
  typeof import.meta?.url === 'string' && import.meta.url
    ? path.dirname(fileURLToPath(import.meta.url))
    : process.cwd();

export const SERVER_ROOT = findServerRoot(startDir);
export const SEED_DATA_DIR = path.join(SERVER_ROOT, 'seed', 'data');
export const SEED_IMAGES_DIR = path.join(SERVER_ROOT, 'seed', 'images');
export const SCHEMA_DIR = path.join(SERVER_ROOT, 'src', 'db');
export const ENV_FILE = path.join(SERVER_ROOT, '.env');
export const CLIENT_DIST_DIR = path.resolve(SERVER_ROOT, '..', 'client', 'dist');

/** Resolves a possibly-relative path against the server root. */
export function resolveFromServerRoot(p: string): string {
  return path.isAbsolute(p) ? p : path.resolve(SERVER_ROOT, p);
}
