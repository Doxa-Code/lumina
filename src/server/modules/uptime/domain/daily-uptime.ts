/** Checks of a monitor in one day (UTC) and how many of them failed. */
export interface DailyCheckCount {
  day: string;
  checks: number;
  failures: number;
}

export interface DailyUptime {
  /** YYYY-MM-DD, UTC. */
  day: string;
  /** Share of checks that found the URL up, 0 to 1; null on a day without checks. */
  uptime: number | null;
}

const dayOf = (moment: Date) => moment.toISOString().slice(0, 10);

/** One bar per day of the last `days` days, oldest first, as a status page draws them. */
export function dailyUptime(counts: readonly DailyCheckCount[], days: number, now: Date): DailyUptime[] {
  const byDay = new Map(counts.map((count) => [count.day, count]));
  return Array.from({ length: days }, (_, index) => {
    const day = dayOf(new Date(now.getTime() - (days - 1 - index) * 24 * 60 * 60 * 1000));
    const count = byDay.get(day);
    return { day, uptime: count && count.checks > 0 ? (count.checks - count.failures) / count.checks : null };
  });
}

/** The uptime of the whole period, weighting each day by its checks; null without any check. */
export function overallUptime(counts: readonly DailyCheckCount[]): number | null {
  const checks = counts.reduce((sum, count) => sum + count.checks, 0);
  if (checks === 0) return null;
  return (checks - counts.reduce((sum, count) => sum + count.failures, 0)) / checks;
}
