interface PgError {
  code?: string;
  constraint?: string;
  detail?: string;
  cause?: unknown;
}

/**
 * Drizzle wraps driver errors in `DrizzleQueryError`, so the PostgreSQL
 * `code`/`constraint` live on the `cause` chain rather than the thrown object.
 */
function asPgError(error: unknown): PgError {
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return {};
    const candidate = current as PgError;
    if (typeof candidate.code === 'string') return candidate;
    current = candidate.cause;
  }
  return {};
}

export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  const pgError = asPgError(error);
  return pgError.code === '23505' && (!constraint || pgError.constraint === constraint);
}

export function isCheckViolation(error: unknown, constraint?: string): boolean {
  const pgError = asPgError(error);
  return pgError.code === '23514' && (!constraint || pgError.constraint === constraint);
}

export function isForeignKeyViolation(error: unknown): boolean {
  return asPgError(error).code === '23503';
}
