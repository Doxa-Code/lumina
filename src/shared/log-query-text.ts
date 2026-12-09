/**
 * Writing clauses of the log search (see the log query in the glossary) from the client: the fields panel,
 * the filter buttons of a log and old links (`?serviceName=&severity=&attr=key=value`).
 */

const KEY = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;

/** A value as the search reads it back: quoted when it has spaces or quotes, or would read as `*` or a /regex/. */
export function quoted(value: string): string {
  const plain = value !== '' && value !== '*' && !/[\s"]/.test(value) && !(value.startsWith('/') && value.endsWith('/'));
  return plain ? value : `"${value.replace(/"/g, '\\"')}"`;
}

/** `@key:value` (an attribute, even when its key is also a log field name), or null for a key the search cannot name. */
export function attributeClause(key: string, value: string, exclude = false): string | null {
  if (!KEY.test(key)) return null;
  return `${exclude ? '-' : ''}@${key}:${quoted(value)}`;
}

/** `field:value` for a log field (`service`, `level`, `trace_id`). */
export const fieldClause = (field: string, value: string, exclude = false): string => `${exclude ? '-' : ''}${field}:${quoted(value)}`;

/** The search with the clause at the end, unless it already has it. */
export function appendClause(query: string, clause: string): string {
  const text = query.trim();
  if (text.split(/\s+/).includes(clause)) return text;
  return text === '' ? clause : `${text} ${clause}`;
}

/** The search of a link that still carries the old filters: they become clauses in front of it. */
export function queryFromLink(link: { search: string; serviceName: string | null; severity: number | null; attr: readonly string[] }): string {
  const clauses: string[] = [];
  if (link.serviceName) clauses.push(fieldClause('service', link.serviceName));
  if (link.severity !== null) clauses.push(`level>=${link.severity}`);
  for (const filter of link.attr) {
    const separator = filter.indexOf('=');
    if (separator <= 0) continue;
    const clause = attributeClause(filter.slice(0, separator).trim(), filter.slice(separator + 1).trim());
    if (clause) clauses.push(clause);
  }
  return [...clauses, link.search.trim()].filter((part) => part !== '').join(' ');
}
