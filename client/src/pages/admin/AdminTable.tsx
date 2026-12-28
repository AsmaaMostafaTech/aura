import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui';

export interface AdminColumn<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
  align?: 'left' | 'right' | 'center';
  /** Fixed width (Tailwind class) applied to header + cells, e.g. `w-24`. */
  width?: string;
  /** Hide below this breakpoint (`hidden md:table-cell`). */
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl';
  /** Column can be sorted; `sortKey` is sent to the parent (defaults to `key`). */
  sortable?: boolean;
  sortKey?: string;
}

export interface SortState {
  key: string;
  dir: 'asc' | 'desc';
}

interface AdminTableProps<T> {
  columns: AdminColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  loadingRows?: number;
  /** Error object; renders the error state with retry. */
  error?: unknown;
  onRetry?: () => void;
  onRowClick?: (row: T) => void;
  /** Custom empty state node; otherwise built from title/description/action. */
  empty?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  emptyIcon?: ReactNode;
  sort?: SortState | null;
  onSort?: (sort: SortState) => void;
  page?: number;
  totalPages?: number;
  onPage?: (page: number) => void;
  total?: number;
  pageSize?: number;
  /** Constrain height and make the header sticky inside the scroll area. */
  maxHeight?: number;
  dense?: boolean;
  className?: string;
  /** Caption shown above the table on the right (e.g. "48 products"). */
  caption?: ReactNode;
}

const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell' } as const;
const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' } as const;
const hideClass = (bp?: 'sm' | 'md' | 'lg' | 'xl') => (bp ? HIDE[bp] : '');
const SKELETON_WIDTHS = ['w-2/3', 'w-1/2', 'w-3/4', 'w-1/3', 'w-3/5', 'w-2/5'];

/**
 * Back-office table: hairline rows, 13px text, uppercase eyebrow headers,
 * skeleton rows while loading, empty / error states and pagination.
 */
export function AdminTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  loadingRows = 6,
  error,
  onRetry,
  onRowClick,
  empty,
  emptyTitle = 'Nothing here yet',
  emptyDescription,
  emptyAction,
  emptyIcon,
  sort,
  onSort,
  page,
  totalPages,
  onPage,
  total,
  pageSize,
  maxHeight,
  dense,
  className,
  caption,
}: AdminTableProps<T>) {
  const colSpan = columns.length;
  const showPagination = totalPages !== undefined && totalPages > 1 && onPage;

  const toggleSort = (col: AdminColumn<T>) => {
    if (!onSort || !col.sortable) return;
    const key = col.sortKey ?? col.key;
    if (sort?.key === key) onSort({ key, dir: sort.dir === 'asc' ? 'desc' : 'asc' });
    else onSort({ key, dir: 'asc' });
  };

  const body = () => {
    if (loading) {
      return Array.from({ length: loadingRows }, (_, r) => (
        <tr key={`skeleton-${r}`} className="divide-x divide-line">
          {columns.map((c, i) => (
            <td key={c.key} className={cn('px-4 py-4', dense ? 'py-3' : 'py-4', hideClass(c.hideBelow), c.className)}>
              <Skeleton className={cn('h-3.5', SKELETON_WIDTHS[(r + i) % SKELETON_WIDTHS.length])} />
            </td>
          ))}
        </tr>
      ));
    }
    if (error) {
      return (
        <tr>
          <td colSpan={colSpan}>
            <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={onRetry} className="py-14" />
          </td>
        </tr>
      );
    }
    if (rows.length === 0) {
      return (
        <tr>
          <td colSpan={colSpan}>
            {empty ?? <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} action={emptyAction} className="py-14" />}
          </td>
        </tr>
      );
    }
    return rows.map((row) => (
      <tr
        key={rowKey(row)}
        onClick={onRowClick ? () => onRowClick(row) : undefined}
        className={cn('divide-x divide-line transition-colors', onRowClick && 'cursor-pointer hover:bg-surface-2/60')}
      >
        {columns.map((c) => (
          <td key={c.key} className={cn('px-4 align-middle text-[13px] text-ink-soft', dense ? 'py-2.5' : 'py-4', ALIGN[c.align ?? 'left'], hideClass(c.hideBelow), c.className)}>
            {c.render(row)}
          </td>
        ))}
      </tr>
    ));
  };

  return (
    <div className={cn('flex flex-col', className)}>
      {caption && <div className="mb-3 text-[12px] text-ink-muted">{caption}</div>}
      <div className="overflow-x-auto border-t border-line" style={maxHeight ? { maxHeight } : undefined}>
        <table className="w-full min-w-[640px] border-collapse text-[13px]">
          <thead className={cn(maxHeight ? 'sticky top-0 z-10 bg-surface' : 'bg-surface')}>
            <tr className="divide-x divide-line border-b border-line">
              {columns.map((c) => {
                const active = sort && sort.key === (c.sortKey ?? c.key);
                const SortIcon = active ? (sort!.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    onClick={() => toggleSort(c)}
                    className={cn(
                      'whitespace-nowrap px-4 py-3 text-left eyebrow text-ink-muted',
                      c.sortable && onSort && 'cursor-pointer select-none hover:text-ink',
                      ALIGN[c.align ?? 'left'],
                      hideClass(c.hideBelow),
                      c.width,
                      c.headerClassName,
                    )}
                  >
                    <span className={cn('inline-flex items-center gap-1', c.align === 'right' && 'flex-row-reverse')}>
                      {c.header}
                      {c.sortable && onSort && <SortIcon className={cn('h-3 w-3', active ? 'text-accent' : 'opacity-40')} strokeWidth={1.5} />}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">{body()}</tbody>
        </table>
      </div>
      {showPagination && (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-[12px] text-ink-muted tabular">
            {total !== undefined && pageSize ? (
              <>
                Showing {Math.min((page! - 1) * pageSize + 1, total)}–{Math.min(page! * pageSize, total)} of {total}
              </>
            ) : (
              <>
                Page {page} of {totalPages}
              </>
            )}
          </p>
          <nav className="flex items-center gap-1" aria-label="Pagination">
            <PageBtn disabled={page === 1} onClick={() => onPage(page! - 1)} label="Previous page">
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </PageBtn>
            {paginationItems(page!, totalPages!).map((p, i) =>
              p === '…' ? (
                <span key={`e${i}`} className="px-1.5 text-ink-faint">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => onPage(p)}
                  aria-current={p === page ? 'page' : undefined}
                  className={cn('h-8 min-w-8 px-2 text-[13px] font-semibold tabular transition-colors', p === page ? 'bg-ink text-canvas' : 'text-ink-muted hover:bg-surface-2 hover:text-ink')}
                >
                  {p}
                </button>
              ),
            )}
            <PageBtn disabled={page === totalPages} onClick={() => onPage(page! + 1)} label="Next page">
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </PageBtn>
          </nav>
        </div>
      )}
    </div>
  );
}

function PageBtn({ disabled, onClick, label, children }: { disabled: boolean; onClick: () => void; label: string; children: ReactNode }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} aria-label={label} className="flex h-8 w-8 items-center justify-center text-ink transition-colors hover:bg-surface-2 disabled:opacity-30">
      {children}
    </button>
  );
}

function paginationItems(page: number, totalPages: number): (number | '…')[] {
  const pages: (number | '…')[] = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  return pages;
}
