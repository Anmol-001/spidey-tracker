import React from 'react';
import { Button } from './Button';
import type { PaginationMeta } from '../../types/api.types';

export interface PaginationProps {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ pagination, onPageChange }) => (
  <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
    <Button
      variant="secondary"
      size="sm"
      disabled={!pagination.hasPrevPage}
      onClick={() => onPageChange(pagination.page - 1)}
    >
      Previous
    </Button>
    <span className="text-slate-400">
      Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
    </span>
    <Button
      variant="secondary"
      size="sm"
      disabled={!pagination.hasNextPage}
      onClick={() => onPageChange(pagination.page + 1)}
    >
      Next
    </Button>
  </nav>
);
