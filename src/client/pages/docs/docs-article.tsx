import type { ReactNode } from 'react';

/** The scrolling column a page of the docs is read in. */
export function DocsArticle({ children }: { children: ReactNode }) {
  return (
    <div className="h-full overflow-y-auto">
      <article className="w-full space-y-8 px-6 py-10 lg:px-10">{children}</article>
    </div>
  );
}
