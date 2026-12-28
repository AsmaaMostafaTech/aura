import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, Loader2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/services';
import { errorMessage } from './lib';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 8 * 1024 * 1024;

interface UploadItem {
  id: string;
  name: string;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  message?: string;
}

interface ImageUploaderProps {
  /** Called once per uploaded file with the stored URL. */
  onUploaded: (url: string) => void;
  multiple?: boolean;
  label?: string;
  hint?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Drag-and-drop image upload (`adminApi.upload`). Validates type/size client-side
 * and shows a progress bar per file while the request is in flight.
 */
export function ImageUploader({ onUploaded, multiple = false, label = 'Images', hint = 'JPEG, PNG or WebP · up to 8 MB each', className, compact }: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const [dragging, setDragging] = useState(false);
  const [items, setItems] = useState<UploadItem[]>([]);

  const patch = (id: string, p: Partial<UploadItem>) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)));

  const run = async (file: File) => {
    const id = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (!ALLOWED.includes(file.type)) {
      toast({ title: 'Unsupported file type', description: `${file.name} — use JPEG, PNG or WebP.`, kind: 'error' });
      return;
    }
    if (file.size > MAX_BYTES) {
      toast({ title: 'File too large', description: `${file.name} exceeds 8 MB.`, kind: 'error' });
      return;
    }
    setItems((list) => [...list, { id, name: file.name, progress: 0, status: 'uploading' }]);
    // The API helper doesn't expose upload progress; animate towards completion and settle on response.
    const timer = window.setInterval(() => {
      setItems((list) => list.map((it) => (it.id === id && it.status === 'uploading' ? { ...it, progress: Math.min(90, it.progress + Math.max(2, (90 - it.progress) / 6)) } : it)));
    }, 120);
    try {
      const { url } = await adminApi.upload(file);
      window.clearInterval(timer);
      patch(id, { progress: 100, status: 'done' });
      onUploaded(url);
      window.setTimeout(() => setItems((list) => list.filter((it) => it.id !== id)), 1800);
    } catch (err) {
      window.clearInterval(timer);
      patch(id, { status: 'error', message: errorMessage(err, 'Upload failed') });
      toast({ title: 'Upload failed', description: errorMessage(err, 'The image could not be uploaded.'), kind: 'error' });
    }
  };

  const onFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    (multiple ? list : list.slice(0, 1)).forEach((f) => void run(f));
  };

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    onFiles(e.target.files);
    e.target.value = '';
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    onFiles(e.dataTransfer.files);
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="eyebrow text-ink-muted">{label}</span>
        <span className="text-[11px] text-ink-faint">{hint}</span>
      </div>
      <div
        role="button"
        tabIndex={0}
        aria-label={`Upload ${label.toLowerCase()}`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center border border-dashed text-center transition-colors',
          compact ? 'gap-2 px-4 py-5' : 'gap-3 px-6 py-10',
          dragging ? 'border-ink bg-surface-2' : 'border-line-strong bg-surface-2/40 hover:border-ink hover:bg-surface-2/70',
        )}
      >
        <ImagePlus className={cn('text-ink-muted', compact ? 'h-5 w-5' : 'h-6 w-6')} strokeWidth={1.25} />
        <div>
          <p className="text-[13px] font-semibold text-ink">Drop {multiple ? 'images' : 'an image'} here or browse</p>
          <p className="mt-0.5 text-[12px] text-ink-muted">{multiple ? 'You can select several files at once' : 'Click to choose a file'}</p>
        </div>
        <input ref={inputRef} type="file" accept={ALLOWED.join(',')} multiple={multiple} className="sr-only" onChange={onChange} />
      </div>
      {items.length > 0 && (
        <ul className="divide-y divide-line border-t border-line" aria-live="polite">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-3 py-2 text-[12px]">
              {it.status === 'done' ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" strokeWidth={1.5} /> : it.status === 'error' ? <AlertCircle className="h-4 w-4 shrink-0 text-danger" strokeWidth={1.5} /> : <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" strokeWidth={1.5} />}
              <span className="min-w-0 flex-1 truncate text-ink">{it.name}</span>
              {it.status === 'uploading' && (
                <span className="flex w-32 items-center gap-2">
                  <span className="h-px flex-1 overflow-hidden bg-line">
                    <span className="block h-full bg-accent transition-[width] duration-200" style={{ width: `${it.progress}%` }} />
                  </span>
                  <span className="w-8 text-right tabular text-ink-muted">{Math.round(it.progress)}%</span>
                </span>
              )}
              {it.status === 'done' && <span className="text-success">Uploaded</span>}
              {it.status === 'error' && <span className="text-danger">{it.message}</span>}
            </li>
          ))}
        </ul>
      )}
      <p className="flex items-center gap-1.5 text-[11px] text-ink-faint">
        <Upload className="h-3 w-3" strokeWidth={1.5} />
        Uploaded files are stored on the server or Cloudinary when configured.
      </p>
    </div>
  );
}
