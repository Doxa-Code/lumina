const DAY_MS = 24 * 60 * 60 * 1000;
const UNIT_MS: Readonly<Record<string, number>> = { m: 60 * 1000, h: 60 * 60 * 1000, d: DAY_MS };

/** The start of a range like `15m`, `24h` or `7d` that ends now; the last 24 hours when the range reads otherwise. */
export function startOfRange(range: string, now = new Date()): Date {
  const match = /^(\d+)(m|h|d)$/.exec(range);
  const span = match ? Number.parseInt(match[1] ?? '', 10) * (UNIT_MS[match[2] ?? ''] ?? 0) : DAY_MS;
  return new Date(now.getTime() - span);
}
