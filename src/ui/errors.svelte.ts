import { AppError } from '../shared/appError';

export const errorBar = $state({ message: null as string | null });

/** Shows an error to the user. AppError messages are written for people; other errors are unexpected. */
export function reportError(error: unknown): void {
  if (error instanceof AppError) {
    // The technical cause stays available for whoever helps the user.
    if (error.cause !== undefined) console.error(error.cause);
    errorBar.message = error.message;
    return;
  }
  console.error(error);
  const detail = error instanceof Error ? error.message : String(error);
  errorBar.message = `Wystąpił nieoczekiwany błąd: ${detail}`;
}

/** Runs an action started by the user and reports its error instead of letting it disappear. */
export async function attempt(action: () => Promise<void>): Promise<void> {
  try {
    await action();
  } catch (error) {
    reportError(error);
  }
}
