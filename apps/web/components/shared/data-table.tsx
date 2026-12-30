'use client';

import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';

import { cn } from '../../lib/cn';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Makes the column sortable. */
  sort?: (row: T) => string | number;
  className?: string;
  /** Used in the phone list, where there is no column header to explain a value. */
  phoneCell?: (row: T) => ReactNode;
  /** Left out of the phone list, where space goes to what identifies the record. */
  wideOnly?: boolean;
}

/**
 * A table on wide screens, a list of records on phones. The first column is the
 * record itself and opens it; `actions` holds a menu for everything else.
 */
export function DataTable<T extends { id: string }>({ caption, columns, rows, href, onOpen, openLabel, actions, initialSort, pinHeader = true }: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  href?: (row: T) => string;
  onOpen?: (row: T) => void;
  openLabel?: (row: T) => string;
  actions?: (row: T) => ReactNode;
  initialSort?: { key: string; descending: boolean };
  /** Off inside a Matter, where its own bar already stays at the top. */
  pinHeader?: boolean;
}) {
  const [sort, setSort] = useState(initialSort ?? null);
  const sorted = useMemo(() => {
    const by = sort && columns.find((column) => column.key === sort.key)?.sort;
    if (!sort || !by) return rows;
    return [...rows].sort((a, b) => {
      const x = by(a); const y = by(b);
      const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), ['en', 'bn'], { numeric: true });
      return sort.descending ? -order : order;
    });
  }, [columns, rows, sort]);

  const [first, ...rest] = columns;
  if (!first) return null;
  const open = (row: T) => {
    const style = 'rounded-sm text-left outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary';
    if (href) return <Link href={href(row)} className={style} aria-label={openLabel?.(row)}>{first.cell(row)}</Link>;
    if (onOpen) return <button type="button" onClick={() => onOpen(row)} className={style} aria-label={openLabel?.(row)}>{first.cell(row)}</button>;
    return first.cell(row);
  };
  const interactive = Boolean(href || onOpen);

  return (
    <>
      <table className="w-full border-collapse text-left max-md:hidden">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const active = sort?.key === column.key;
              const Arrow = sort?.descending ? ArrowDown : ArrowUp;
              return (
                <th key={column.key} scope="col" aria-sort={active ? (sort.descending ? 'descending' : 'ascending') : undefined} className={cn('h-10 border-y bg-sheet px-3 text-sm font-[540] text-muted first:pl-5 last:pr-5', pinHeader && 'sticky top-0 z-20')}>
                  {column.sort ? (
                    <button type="button" className="group -mx-1.5 inline-flex h-8 items-center gap-1 rounded-sm px-1.5 transition-colors duration-120 hover:text-ink"
                      onClick={() => setSort({ key: column.key, descending: active ? !sort.descending : false })}>
                      {column.header}
                      <Arrow aria-hidden="true" className={cn('size-3.5 transition-opacity duration-120', active ? 'opacity-100' : 'opacity-0 group-hover:opacity-50 group-focus-visible:opacity-50')} />
                    </button>
                  ) : column.header}
                </th>
              );
            })}
            {actions && <th scope="col" className={cn('w-16 border-y bg-sheet', pinHeader && 'sticky top-0 z-20')}><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.id} className={cn('group relative border-b transition-colors duration-120 last:border-b-0', interactive && 'hover:bg-sunken')}>
              <td className={cn('h-14 py-2 pr-3 pl-5', first.className)}>{open(row)}</td>
              {rest.map((column) => <td key={column.key} className={cn('px-3 py-2 last:pr-5', column.className)}>{column.cell(row)}</td>)}
              {actions && <td className="relative z-10 pr-3 pl-2 text-right">{actions(row)}</td>}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="border-t md:hidden" aria-label={caption}>
        {sorted.map((row) => (
          <li key={row.id} className="relative flex items-start gap-2 border-b px-4 py-3.5 last:border-b-0 active:bg-sunken">
            <div className="min-w-0 flex-1">
              {open(row)}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
                {rest.filter((column) => !column.wideOnly).map((column) => { const cell = (column.phoneCell ?? column.cell)(row); return cell ? <div key={column.key}><span className="sr-only">{column.header}: </span>{cell}</div> : null; })}
              </div>
            </div>
            {actions && <div className="relative z-10">{actions(row)}</div>}
          </li>
        ))}
      </ul>
    </>
  );
}

export function SearchBox({ value, onChange, label, wide }: { value: string; onChange: (value: string) => void; label: string; wide?: boolean }) {
  return (
    <div className={cn('relative w-full', !wide && 'md:w-72')}>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      <input type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-md border border-control bg-sheet pr-9 pl-9 text-sm transition-[border-color,box-shadow] duration-120 hover:border-primary focus:border-primary focus:ring-3 focus:ring-primary/20 focus:outline-none max-md:h-11 max-md:text-[16px] [&::-webkit-search-cancel-button]:hidden" />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-sm text-muted hover:text-ink"><X className="size-4" /></button>}
    </div>
  );
}

/** Matches every typed word, in any order, in English or Bangla. */
export function matchesSearch(query: string, ...values: Array<string | null | undefined>): boolean {
  const text = values.filter(Boolean).join(' ').normalize('NFC').toLowerCase();
  return query.normalize('NFC').toLowerCase().split(/\s+/u).every((word) => text.includes(word));
}
