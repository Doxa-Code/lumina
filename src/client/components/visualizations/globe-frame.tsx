import type { ReactNode } from 'react';

/**
 * The technical frame around the 3D globe: corner marks, a figure caption and the legend of what it draws.
 * The globe itself goes in `children`.
 */
export function GlobeFrame({ children }: { children: ReactNode }) {
  const corner = 'pointer-events-none absolute h-5 w-5 border-primary';
  return (
    <div className="relative aspect-square w-full max-w-[640px]">
      <span className={`${corner} left-0 top-0 border-l-2 border-t-2`} />
      <span className={`${corner} right-0 top-0 border-r-2 border-t-2`} />
      <span className={`${corner} bottom-0 left-0 border-b-2 border-l-2`} />
      <span className={`${corner} bottom-0 right-0 border-b-2 border-r-2`} />
      <p className="pointer-events-none absolute left-7 top-1 text-[10px] uppercase tracking-widest text-muted-foreground">
        Fig. 01 — Requests across services
      </p>
      <div className="absolute inset-0">{children}</div>
      <ul className="pointer-events-none absolute bottom-2 left-7 flex flex-wrap gap-x-4 gap-y-1 text-[10px] uppercase tracking-widest text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-2 bg-primary" /> Service
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-primary" /> Request
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-destructive" /> Failing
        </li>
        <li className="hidden sm:block">Drag to spin</li>
      </ul>
    </div>
  );
}
