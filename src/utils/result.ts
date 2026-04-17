/**
 * Result type for service-layer functions.
 * Prefer returning Result<T, E> over throwing errors.
 * Middleware is the only place that should throw.
 */
export type Result<T, E = ServiceError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export interface ServiceError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}
