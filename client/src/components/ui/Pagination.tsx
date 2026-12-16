import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';
import type { PaginationMeta } from '../../types/api.types';

export interface PaginationProps {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
  /** What is being counted, e.g. ['issue', 'issues'] */
  noun?: [singular: string, plural: string];
}

export const Pagination: React.FC<PaginationProps> = ({
  pagination,
  onPageChange,
  noun = ['result', 'results'],
}) => {
  if (pagination.totalPages <= 1) {
    return (
      <p className="text-sm text-ink-faint">
        {pagination.total} {pagination.total === 1 ? noun[0] : noun[1]}
      </p>
    );
  }

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 text-sm">
      <Button
        variant="secondary"
        size="sm"
        disabled={!pagination.hasPrevPage}
        onClick={() => onPageChange(pagination.page - 1)}
      >
        <ChevronLeft className="-ml-1 h-4 w-4" aria-hidden="true" />
        Previous
      </Button>
      <span className="text-center text-ink-faint">
        Page {pagination.page} of {pagination.totalPages}
        <span className="hidden sm:inline">
          , {pagination.total} {pagination.total === 1 ? noun[0] : noun[1]}
        </span>
      </span>
      <Button
        variant="secondary"
        size="sm"
        disabled={!pagination.hasNextPage}
        onClick={() => onPageChange(pagination.page + 1)}
      >
        Next
        <ChevronRight className="-mr-1 h-4 w-4" aria-hidden="true" />
      </Button>
    </nav>
  );
};
