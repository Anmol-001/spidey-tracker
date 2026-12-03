import { PaginationMetaDto } from '../types/api.types.js';

/**
 * Builds pagination metadata for offset-paginated list endpoints
 *
 * @param page - Requested 1-based page number
 * @param limit - Page size
 * @param total - Total number of matching documents
 * @returns Pagination metadata
 */
export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMetaDto {
  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1 && page <= totalPages + 1,
  };
}
