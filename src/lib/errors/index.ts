/**
 * An error whose message is safe to show to end users. Anything that is not a
 * `UserFacingError` (database errors, library errors, Zod internals) is replaced
 * with a generic fallback before it reaches the client, so internal details
 * such as table, column or constraint names are never leaked.
 */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}

export function toPublicErrorMessage(err: unknown, fallback: string): string {
  return err instanceof UserFacingError ? err.message : fallback;
}

interface DbErrorLike {
  code?: string;
  message?: string;
}

/**
 * Maps a PostgREST / Postgres error to a message that is safe to return to the
 * browser. `P0001` errors are `raise exception` messages written by our own
 * RPCs, so they are intended for users.
 */
export function toPublicDbError(error: DbErrorLike | null | undefined, fallback: string): string {
  if (!error) return fallback;
  switch (error.code) {
    case "P0001":
      return error.message || fallback;
    case "23505":
      return "A record with these details already exists.";
    case "23503":
      return "This record references data that no longer exists, or is still in use.";
    case "23514":
    case "22P02":
    case "22007":
    case "22008":
      return "Some values are invalid. Please check the input and try again.";
    case "42501":
      return "You do not have permission to perform this action.";
    default:
      return fallback;
  }
}
