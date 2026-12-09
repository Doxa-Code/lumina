/** How the rows of the telemetry database read back: moments as ISO text, JSON as text, absent text as ''. */

export const momentOf = (text: string): Date => new Date(text);

/** The JSON a column keeps, or the fallback when it holds none (an empty or broken value). */
export function jsonOf<T>(text: string, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/** ClickHouse keeps an absent text as '': the rest of the app reads it as null. */
export const textOrNull = (text: string | null | undefined): string | null => (text ? text : null);
