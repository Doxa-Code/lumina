import { RefreshCw } from 'lucide-react';

/** What a page shows while its code downloads, the first time it is opened. */
export function PageLoading() {
  return (
    <div role="status" className="flex h-full min-h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
      <RefreshCw className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
      Loading...
    </div>
  );
}
