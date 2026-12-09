import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** The steps of a runbook, written in Markdown. */
export function RunbookBody({ body }: { body: string }) {
  return (
    <div className="max-w-none space-y-2 text-sm [&_a]:text-primary [&_a]:underline [&_code]:font-mono [&_h1]:text-lg [&_h1]:font-bold [&_h2]:font-semibold [&_h3]:font-semibold [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
    </div>
  );
}
