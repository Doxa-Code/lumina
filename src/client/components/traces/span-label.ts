interface LabelledSpan {
  name: string;
  attributes: unknown;
}

/** The text of a span node: a muted lead word (`fetch`, `GET`, `SELECT`) and the rest in full colour. */
export interface SpanLabel {
  lead: string;
  rest: string;
}

function spanTitle({ name, attributes }: LabelledSpan): string {
  const attrs = (attributes ?? {}) as Record<string, unknown>;
  const method = attrs['http.method'];

  if (method && attrs['http.target']) return `${method} ${attrs['http.target']}`;
  if (method && attrs['http.url']) {
    try {
      return `${method} ${new URL(String(attrs['http.url'])).pathname}`;
    } catch {
      return `${method} ${attrs['http.url']}`;
    }
  }
  if (attrs['rpc.method']) return String(attrs['rpc.method']);
  if (attrs['db.operation'] && attrs['db.sql.table']) return `${attrs['db.operation']} ${attrs['db.sql.table']}`;
  return name;
}

export function spanLabel(span: LabelledSpan): SpanLabel {
  const title = spanTitle(span).trim();
  const space = title.indexOf(' ');
  if (space < 0) return { lead: '', rest: title };
  return { lead: title.slice(0, space), rest: title.slice(space + 1).trim() };
}
