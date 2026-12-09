const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (value: number, size = 2) => String(value).padStart(size, '0');

function parts(iso: string) {
  const date = new Date(iso);
  const day = `${MONTHS[date.getUTCMonth()]} ${pad(date.getUTCDate())}`;
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
  return { day, time, millis: pad(date.getUTCMilliseconds(), 3) };
}

/** The start of a trace in a list row, in UTC: `Aug 06, 15:18:28`. */
export function traceRowTime(iso: string): string {
  const { day, time } = parts(iso);
  return `${day}, ${time}`;
}

/** The start of an open trace, in UTC and to the millisecond: `Aug 06, 15:18:28.618 (UTC)`. */
export function traceTimestamp(iso: string): string {
  const { day, time, millis } = parts(iso);
  return `${day}, ${time}.${millis} (UTC)`;
}

/** A log inside a span, in UTC and to the millisecond: `15:18:28.618`. The span header already tells the day. */
export function spanLogTime(iso: string): string {
  const { time, millis } = parts(iso);
  return `${time}.${millis}`;
}
