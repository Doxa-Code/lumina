import type { BadgeTone } from '../ui/badge';

/** The OpenTelemetry level of a severity number (ERROR is 17 to 20) and the badge tone it is shown with. */
export function levelOf(severityNumber: number): { name: string; tone: BadgeTone } {
  if (severityNumber >= 21) return { name: 'fatal', tone: 'danger' };
  if (severityNumber >= 17) return { name: 'error', tone: 'danger' };
  if (severityNumber >= 13) return { name: 'warn', tone: 'warning' };
  if (severityNumber >= 9) return { name: 'info', tone: 'info' };
  if (severityNumber >= 5) return { name: 'debug', tone: 'neutral' };
  return { name: 'trace', tone: 'neutral' };
}

export interface AttributeEntry {
  /** The path the search reads the value by (`order.id`). */
  key: string;
  value: unknown;
  text: string;
}

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Every leaf value of the attributes with its path; arrays stay whole. */
export function flattenAttributes(attributes: Record<string, unknown>, prefix = ''): AttributeEntry[] {
  return Object.entries(attributes).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isObject(value)) return flattenAttributes(value, path);
    return [{ key: path, value, text: typeof value === 'string' ? value : JSON.stringify(value) }];
  });
}
