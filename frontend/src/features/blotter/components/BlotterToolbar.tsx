'use client';

import { Plus, RefreshCw, Search, X } from 'lucide-react';

interface BlotterToolbarProps {
  search: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusChange: (val: string) => void;
  sideFilter: string;
  onSideChange: (val: string) => void;
  bookFilter: string;
  onBookChange: (val: string) => void;
  books: string[];
  filteredCount: number;
  totalCount: number;
  loading: boolean;
  canMutate: boolean;
  onRefresh: () => void;
  onOpenCreate: () => void;
  onResetFilters: () => void;
}

export function BlotterToolbar({
  search,
  onSearchChange,
  statusFilter,
  onStatusChange,
  sideFilter,
  onSideChange,
  bookFilter,
  onBookChange,
  books,
  filteredCount,
  totalCount,
  loading,
  canMutate,
  onRefresh,
  onOpenCreate,
  onResetFilters,
}: BlotterToolbarProps) {
  const hasFilters =
    search.trim() !== '' ||
    statusFilter !== 'ALL' ||
    sideFilter !== 'ALL' ||
    bookFilter !== 'ALL';

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-1 flex-wrap items-center gap-2.5">
        <div className="relative min-w-[230px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search ID, Symbol, Trader, Cpty..."
            className="w-full rounded-md border border-slate-700 bg-slate-950 py-1.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
          className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="ALL">Status: All</option>
          <option value="ACTIVE">Active Only</option>
          <option value="CANCELLED">Cancelled Only</option>
        </select>

        <select
          aria-label="Filter by side"
          value={sideFilter}
          onChange={(e) => onSideChange(e.target.value)}
          className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="ALL">Side: All</option>
          <option value="BUY">Buy</option>
          <option value="SELL">Sell</option>
        </select>

        <select
          aria-label="Filter by book"
          value={bookFilter}
          onChange={(e) => onBookChange(e.target.value)}
          className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="ALL">Book: All</option>
          {books.map((book) => (
            <option key={book} value={book}>
              {book}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-2.5 lg:justify-end">
        <span className="font-mono text-xs tabular-nums text-slate-400">
          Showing <strong className="text-slate-200">{filteredCount}</strong> of {totalCount}
        </span>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>

        {canMutate && (
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-500"
          >
            <Plus className="h-4 w-4" />
            Book Trade
          </button>
        )}
      </div>
    </div>
  );
}
