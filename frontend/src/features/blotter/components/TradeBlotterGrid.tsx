'use client';

import { useMemo, useState } from 'react';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from '@tanstack/react-table';
import { ArrowUpDown, Ban, Edit3, History } from 'lucide-react';
import { Trade } from '../types/trade.types';
import { formatCurrency } from '../utils/position-math';

interface TradeBlotterGridProps {
  trades: Trade[];
  highlightedTradeIds: Record<string, number>;
  canMutate: boolean;
  onAmend: (trade: Trade) => void;
  onCancel: (trade: Trade) => void;
  onViewAudit: (trade: Trade) => void;
}

export function TradeBlotterGrid({
  trades,
  highlightedTradeIds,
  canMutate,
  onAmend,
  onCancel,
  onViewAudit,
}: TradeBlotterGridProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'tradeTimestamp', desc: true },
  ]);

  const columns = useMemo<ColumnDef<Trade>[]>(
    () => [
      {
        accessorKey: 'tradeId',
        header: 'Trade ID',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-sky-400">
            {row.original.tradeId}
          </span>
        ),
      },
      {
        accessorKey: 'tradeTimestamp',
        header: 'Execution Time',
        cell: ({ row }) => {
          const dt = new Date(row.original.tradeTimestamp);
          return (
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })}{' '}
              {dt.toLocaleTimeString('en-US', {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          );
        },
      },
      {
        accessorKey: 'symbol',
        header: 'Symbol',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-bold tracking-wide text-slate-100">
            {row.original.symbol}
          </span>
        ),
      },
      {
        accessorKey: 'side',
        header: 'Side',
        cell: ({ row }) => {
          const isBuy = row.original.side === 'BUY';
          return (
            <span
              className={`inline-flex rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                isBuy
                  ? 'bg-emerald-500/15 text-emerald-400 ring-1 ring-inset ring-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-400 ring-1 ring-inset ring-rose-500/30'
              }`}
            >
              {row.original.side}
            </span>
          );
        },
      },
      {
        accessorKey: 'quantity',
        header: () => <div className="text-right">Quantity</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-medium tabular-nums text-slate-200">
            {row.original.quantity.toLocaleString()}
          </div>
        ),
      },
      {
        accessorKey: 'price',
        header: () => <div className="text-right">Price</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-medium tabular-nums text-slate-200">
            ${row.original.price.toFixed(4)}
          </div>
        ),
      },
      {
        id: 'notional',
        accessorFn: (row) => row.quantity * row.price,
        header: () => <div className="text-right">Gross Notional</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-semibold tabular-nums text-slate-100">
            {formatCurrency(row.original.quantity * row.original.price)}
          </div>
        ),
      },
      {
        accessorKey: 'trader',
        header: 'Trader',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-300">{row.original.trader}</span>
        ),
      },
      {
        accessorKey: 'book',
        header: 'Book',
        cell: ({ row }) => (
          <span className="rounded bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {row.original.book}
          </span>
        ),
      },
      {
        accessorKey: 'counterparty',
        header: 'Counterparty',
        cell: ({ row }) => (
          <span className="text-xs text-slate-300">{row.original.counterparty}</span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const isCancelled = row.original.status === 'CANCELLED';
          return (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                isCancelled
                  ? 'bg-slate-800 text-slate-400 ring-1 ring-inset ring-slate-700'
                  : 'bg-sky-500/15 text-sky-300 ring-1 ring-inset ring-sky-500/30'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isCancelled ? 'bg-slate-500' : 'bg-sky-400'
                }`}
              />
              {row.original.status}
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: () => <div className="text-right">Actions</div>,
        enableSorting: false,
        cell: ({ row }) => {
          const trade = row.original;
          const isCancelled = trade.status === 'CANCELLED';
          const actionsDisabled = !canMutate || isCancelled;

          return (
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => onAmend(trade)}
                disabled={actionsDisabled}
                title={isCancelled ? 'Cancelled trades cannot be amended' : 'Amend trade'}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-medium text-slate-200 hover:border-sky-500/60 hover:text-sky-300 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Edit3 className="h-3 w-3" />
                Amend
              </button>

              <button
                type="button"
                onClick={() => onCancel(trade)}
                disabled={actionsDisabled}
                title={isCancelled ? 'Trade already cancelled' : 'Cancel trade'}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-medium text-rose-300 hover:border-rose-500/60 hover:bg-rose-950/40 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Ban className="h-3 w-3" />
                Cancel
              </button>

              <button
                type="button"
                onClick={() => onViewAudit(trade)}
                title="View audit history"
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <History className="h-3 w-3" />
              </button>
            </div>
          );
        },
      },
    ],
    [canMutate, onAmend, onCancel, onViewAudit],
  );

  const table = useReactTable({
    data: trades,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900/70 shadow-xl">
      <div className="max-h-[62vh] overflow-auto">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  return (
                    <th
                      key={header.id}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      className={`whitespace-nowrap px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 ${
                        canSort ? 'cursor-pointer select-none hover:text-slate-200' : ''
                      }`}
                    >
                      <div className="inline-flex items-center gap-1">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort && <ArrowUpDown className="h-3 w-3 opacity-50" />}
                      </div>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody className="divide-y divide-slate-800/70">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-sm text-slate-400">
                  No trades match your current filter criteria.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => {
                const trade = row.original;
                const isCancelled = trade.status === 'CANCELLED';
                const flashKey = highlightedTradeIds[trade.tradeId];

                return (
                  <tr
                    key={`${row.id}-${flashKey ?? 0}`}
                    className={`transition-colors hover:bg-slate-800/45 ${
                      isCancelled ? 'opacity-60' : ''
                    } ${flashKey ? 'animate-row-flash' : ''}`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={`whitespace-nowrap px-3.5 py-2 ${
                          isCancelled ? 'line-through decoration-slate-600' : ''
                        }`}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
