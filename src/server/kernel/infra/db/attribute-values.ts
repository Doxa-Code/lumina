const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function flatten(value: unknown, path: string, into: Record<string, string>): void {
  if (value === null || value === undefined) return;
  if (isObject(value)) {
    for (const [key, inner] of Object.entries(value)) flatten(inner, path ? `${path}.${key}` : key, into);
    return;
  }
  into[path] = typeof value === 'string' ? value : JSON.stringify(value);
}

/**
 * The attributes a filter reads, as the `attribute_values` map of the telemetry tables: every value as text,
 * nested objects reached by a dotted path (`order.id`), so `{"order":{"id":7}}` and `{"order.id":7}` answer
 * the same key. The attributes of the span or log win over the ones of its resource.
 */
export function attributeValuesOf(attributes: unknown, resourceAttributes: unknown): Record<string, string> {
  const values: Record<string, string> = {};
  flatten(isObject(resourceAttributes) ? resourceAttributes : {}, '', values);
  flatten(isObject(attributes) ? attributes : {}, '', values);
  return values;
}
