/**
 * What a span did: handled a request (SERVER), made one (CLIENT), sent (PRODUCER) or took (CONSUMER) a message,
 * or worked inside its service (INTERNAL).
 */
export type SpanKindName = 'INTERNAL' | 'SERVER' | 'CLIENT' | 'PRODUCER' | 'CONSUMER';

/**
 * The kinds of the OTLP protocol by number. OTLP numbers them from 1 (INTERNAL); 0 is SPAN_KIND_UNSPECIFIED.
 * The JavaScript SDK's own `SpanKind` enum starts at 0: never index this by it.
 */
const OTLP_KINDS: Readonly<Record<number, SpanKindName>> = {
  1: 'INTERNAL',
  2: 'SERVER',
  3: 'CLIENT',
  4: 'PRODUCER',
  5: 'CONSUMER',
};

/**
 * The kind of a span received over OTLP, from its `kind` field. The field is absent when 0 (proto3 leaves defaults
 * out of JSON); unspecified, absent or unknown kinds read as INTERNAL.
 */
export function spanKindOfOtlp(kind: unknown): SpanKindName {
  return (typeof kind === 'number' ? OTLP_KINDS[kind] : undefined) ?? 'INTERNAL';
}
