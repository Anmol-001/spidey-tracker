/**
 * Standard API Response Envelope Interface
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: ApiErrorDetails;
}

/**
 * Detailed error structure contained in failed responses
 */
export interface ApiErrorDetails {
  code: string;
  details?: unknown;
}

/**
 * Pagination metadata returned by paginated list endpoints
 */
export interface PaginationMetaDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}
