import { parseAsString, useQueryState } from 'nuqs';

/** The trace opened inside a trace list, kept in the URL (`?trace=<id>`) so reload and shared links keep it open. */
export function useOpenTrace() {
  const [openTraceId, setOpenTraceId] = useQueryState('trace', parseAsString.withOptions({ history: 'replace' }));

  const toggleTrace = (traceId: string) => setOpenTraceId(openTraceId === traceId ? null : traceId);

  return { openTraceId, toggleTrace };
}
