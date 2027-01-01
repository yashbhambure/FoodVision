'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface DiscoveryPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  totalItems?: number;
  pageSize?: number;
  className?: string;
}

export const DiscoveryPagination: React.FC<DiscoveryPaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  pageSize = 20,
  className = '',
}) => {
  if (totalPages <= 1) return null;

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);
      let start = Math.max(2, currentPage - 1);
      let end = Math.min(totalPages - 1, currentPage + 1);

      if (currentPage <= 3) {
        start = 2;
        end = 4;
      } else if (currentPage >= totalPages - 2) {
        start = totalPages - 3;
        end = totalPages - 1;
      }

      if (start > 2) {
        pages.push('...');
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (end < totalPages - 1) {
        pages.push('...');
      }

      pages.push(totalPages);
    }

    return pages;
  };

  const pages = getPageNumbers();

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = totalItems ? Math.min(totalItems, currentPage * pageSize) : currentPage * pageSize;

  return (
    <nav
      aria-label="Discovery pagination"
      className={`flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-[var(--card-border)] ${className}`}
    >
      {/* Readout */}
      <div className="text-xs font-mono text-[var(--color-text-3)] text-center sm:text-left">
        {totalItems !== undefined ? (
          <span>
            Showing <strong className="text-[var(--color-text)]">{startItem}</strong>–
            <strong className="text-[var(--color-text)]">{endItem}</strong> of{' '}
            <strong className="text-[var(--color-text)]">{totalItems}</strong> dishes
          </span>
        ) : (
          <span>
            Page <strong className="text-[var(--color-text)]">{currentPage}</strong> of{' '}
            <strong className="text-[var(--color-text)]">{totalPages}</strong>
          </span>
        )}
      </div>

      {/* Page Navigation Controls */}
      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Go to previous page"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {pages.map((p, idx) => {
          if (p === '...') {
            return (
              <span
                key={`ellipsis-${idx}`}
                className="min-h-[44px] min-w-[36px] flex items-center justify-center text-xs font-mono text-[var(--color-text-3)]"
                aria-hidden="true"
              >
                …
              </span>
            );
          }

          const pageNum = p as number;
          const isCurrent = pageNum === currentPage;

          return (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              aria-current={isCurrent ? 'page' : undefined}
              aria-label={`Page ${pageNum}`}
              className={`min-h-[44px] min-w-[44px] rounded-xl text-xs font-mono font-medium transition-all cursor-pointer ${
                isCurrent
                  ? 'bg-[var(--accent-cyan)] text-[var(--color-on-accent)] font-bold shadow-xs'
                  : 'border border-[var(--card-border)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
              }`}
            >
              {pageNum}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Go to next page"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </nav>
  );
};

