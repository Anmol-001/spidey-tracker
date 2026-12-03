/**
 * Standard API Response Envelope for Client Consumption
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: {
    code: string;
    details?: unknown;
  };
}

/**
 * Offset pagination metadata returned by list endpoints
 */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/**
 * Paginated list payload ({ items, pagination })
 */
export interface Paginated<T> {
  items: T[];
  pagination: PaginationMeta;
}
