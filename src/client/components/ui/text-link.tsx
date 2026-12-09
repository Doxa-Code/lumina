import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { Link, type LinkProps } from 'react-router-dom';

/** A link in the middle of a text. For a link that looks like a button, use `<Button asChild>`. */
export function TextLink(props: Omit<LinkProps, 'className'>) {
  return <Link className="text-primary hover:underline" {...props} />;
}

/** A link to another site, opened in a new tab without handing it this page (noopener). */
export function ExternalTextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="inline-flex min-w-0 items-center gap-1 break-all text-primary hover:underline" href={href} target="_blank" rel="noreferrer noopener">
      {children}
      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
    </a>
  );
}
