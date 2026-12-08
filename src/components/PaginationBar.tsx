"use client";

import React from "react";
import type { PaginationMeta } from "./types";

interface PaginationBarProps {
  pagination?: PaginationMeta;
  onPageChange: (nextPage: number) => void;
  loading?: boolean;
}

export default function PaginationBar({
  pagination,
  onPageChange,
  loading = false,
}: PaginationBarProps) {
  if (!pagination || pagination.total === 0) return null;
  const { page, totalPages, total, pageSize } = pagination;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 mt-3 border-t border-white/10 text-xs font-mono-hud text-slate-400 no-print">
      <div>
        Menampilkan <strong className="text-white">{start}–{end}</strong> dari{" "}
        <strong className="text-white">{total}</strong> data (Hal {page}/{totalPages})
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(1)}
          className="btn-hud btn-hud-ghost px-2 py-1 text-[10px]"
        >
          « Awal
        </button>
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="btn-hud btn-hud-ghost px-2.5 py-1 text-[10px]"
        >
          ‹ Prev
        </button>
        <span className="px-2 py-1 rounded bg-white/5 border border-white/10 text-white text-[11px]">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="btn-hud btn-hud-ghost px-2.5 py-1 text-[10px]"
        >
          Next ›
        </button>
        <button
          type="button"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(totalPages)}
          className="btn-hud btn-hud-ghost px-2 py-1 text-[10px]"
        >
          Akhir »
        </button>
      </div>
    </div>
  );
}
