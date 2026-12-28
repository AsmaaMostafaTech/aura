import fs from 'node:fs';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import type { Env } from '../config/env';
import { ApiError } from '../utils/http';
import { randomToken } from '../utils/ids';

export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export type StorageProvider = 'cloudinary' | 'local';

export function storageProvider(env: Pick<Env, 'cloudinaryUrl'>): StorageProvider {
  return env.cloudinaryUrl ? 'cloudinary' : 'local';
}

/** Throws 422 for unsupported types or oversized payloads. */
export function validateImage(mimetype: string | undefined, size: number): void {
  const type = (mimetype ?? '').toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(type)) {
    throw ApiError.unprocessable('Unsupported file type. Upload a JPEG, PNG or WebP image.', 'UNSUPPORTED_FILE_TYPE', {
      file: 'Must be a JPEG, PNG or WebP image',
    });
  }
  if (size > MAX_UPLOAD_BYTES) {
    throw ApiError.unprocessable('Image is too large. The maximum size is 8 MB.', 'FILE_TOO_LARGE', {
      file: 'Must be 8 MB or smaller',
    });
  }
  if (size === 0) {
    throw ApiError.unprocessable('Uploaded file is empty', 'EMPTY_FILE', { file: 'File is empty' });
  }
}

export function sanitizeFilename(name: string): string {
  const base = path.basename(name).normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return base.slice(-80) || 'upload';
}

function parseCloudinaryUrl(url: string): { cloudName: string; apiKey: string; apiSecret: string } | null {
  const m = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(url.trim());
  if (!m) return null;
  return { apiKey: decodeURIComponent(m[1]), apiSecret: decodeURIComponent(m[2]), cloudName: m[3] };
}

export async function uploadToCloudinary(buffer: Buffer, env: Pick<Env, 'cloudinaryUrl'>, folder = 'aura'): Promise<string> {
  const creds = env.cloudinaryUrl ? parseCloudinaryUrl(env.cloudinaryUrl) : null;
  if (!creds) throw new Error('CLOUDINARY_URL is not configured');
  cloudinary.config({ cloud_name: creds.cloudName, api_key: creds.apiKey, api_secret: creds.apiSecret, secure: true });
  return new Promise<string>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: 'image', folder, unique_filename: true, overwrite: false },
      (error: unknown, result?: UploadApiResponse) => {
        if (error || !result) return reject(error instanceof Error ? error : new Error('Cloudinary upload failed'));
        resolve(result.secure_url);
      },
    );
    const source = new PassThrough();
    source.end(buffer);
    source.pipe(stream);
  });
}

/** Stores an image buffer and returns its public URL (`/uploads/<file>` locally). */
export async function storeImage(
  env: Pick<Env, 'uploadDir' | 'cloudinaryUrl'>,
  buffer: Buffer,
  originalName: string,
  mimetype: string,
): Promise<{ url: string; provider: StorageProvider }> {
  validateImage(mimetype, buffer.length);
  if (storageProvider(env) === 'cloudinary') {
    const url = await uploadToCloudinary(buffer, env);
    return { url, provider: 'cloudinary' };
  }
  const ext = EXTENSIONS[(mimetype ?? '').toLowerCase()] ?? (path.extname(originalName).slice(1) || 'jpg');
  const filename = `${Date.now().toString(36)}-${randomToken(6)}.${ext}`;
  fs.mkdirSync(env.uploadDir, { recursive: true });
  fs.writeFileSync(path.join(env.uploadDir, filename), buffer);
  return { url: `/uploads/${filename}`, provider: 'local' };
}
