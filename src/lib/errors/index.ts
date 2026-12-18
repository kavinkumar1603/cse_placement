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
  details?: string | null;
  hint?: string | null;
}

export const SCHEMA_OUTDATED_MESSAGE =
  "The database is missing a required update. Ask the administrator to apply every SQL migration in supabase/migrations (in order, up to the latest), then try again.";

/**
 * Errors that mean the database is behind the code: a table, view column or
 * function the code needs does not exist yet, or a check constraint still
 * rejects a status the code supports (e.g. 'japanese_training').
 */
export function isSchemaOutdatedError(error: DbErrorLike | null | undefined): boolean {
  if (!error?.code) return false;
  switch (error.code) {
    case "42P01": // undefined_table
    case "42703": // undefined_column
    case "42883": // undefined_function
    case "PGRST202": // function not in the schema cache
    case "PGRST204": // column not in the schema cache
    case "PGRST205": // table not in the schema cache
      return true;
    case "23514":
      return /status(_history_new_status)?_check/i.test(error.message ?? "");
    default:
      return false;
  }
}

/**
 * Logs the real database error on the server (never sent to the browser) and
 * returns a `UserFacingError` with a safe, specific message.
 */
export function dbFailure(
  error: DbErrorLike | null | undefined,
  fallback: string,
  context?: string
): UserFacingError {
  return new UserFacingError(toPublicDbError(error, fallback, context));
}

/**
 * Maps a PostgREST / Postgres error to a message that is safe to return to the
 * browser. `P0001` errors are `raise exception` messages written by our own
 * RPCs, so they are intended for users.
 */
export function toPublicDbError(
  error: DbErrorLike | null | undefined,
  fallback: string,
  context?: string
): string {
  if (!error) return fallback;
  // The real cause goes to the server log only, never to the browser.
  if (process.env.NODE_ENV !== "test") {
    console.error(
      `[db] ${context ?? fallback}`,
      JSON.stringify({ code: error.code, message: error.message, hint: error.hint ?? undefined })
    );
  }
  if (isSchemaOutdatedError(error)) return SCHEMA_OUTDATED_MESSAGE;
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
