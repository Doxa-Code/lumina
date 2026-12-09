import { useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import { Button } from '../ui/button';

/**
 * Copies the address of the screen, filters and period included, to paste in a ticket or a chat.
 * Whoever opens it (and has access to the project) sees the same thing.
 */
export function CopyLinkButton({ label = 'Copy link' }: { label?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button variant="outline" size="sm" onClick={copy} aria-live="polite">
      {copied ? <Check className="mr-2 h-4 w-4" /> : <Link2 className="mr-2 h-4 w-4" />}
      {copied ? 'Copied' : label}
    </Button>
  );
}
