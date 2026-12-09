import { FileCode2, Globe } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { errorMessageOf } from '../../lib/error-messages';
import { formatBytes, timeAgo } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { CodeBlock } from '../../components/ui/code-block';
import { Notice } from '../../components/ui/notice';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { browserSdkSnippets } from './browser-sdk-snippets';

/** How to send errors, requests, logs and recordings from a web application, and the source maps uploaded. */
export function BrowserSdkPage() {
  const { currentProject } = useProjectStore();
  const snippets = browserSdkSnippets(window.location.origin);
  const sourceMaps = trpc.browser.sourceMaps.useQuery(undefined, { enabled: !!currentProject });

  const section = (title: string, description: string, code: string, language: string) => (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">{description}</p>
        <CodeBlock code={code} language={language} />
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Globe className="h-6 w-6" aria-hidden="true" />
          Browser SDK
        </h1>
        <p className="text-muted-foreground">
          Errors, requests, page loads and logs of your web application, each marked with the browser session and the end user,
          and optionally a recording of the session.
        </p>
      </div>

      {section('Install', 'Add the script to every page, before your application code.', snippets.install, 'html')}
      {section('Name the end user', 'So the support team finds their timeline by the id or email of a ticket.', snippets.identify, 'javascript')}
      {section('Errors and logs', 'Uncaught errors and rejected promises are sent on their own. Send the ones you catch too.', snippets.capture, 'javascript')}
      {section('Privacy of recordings', 'Every input is masked. Mark what else must not be seen.', snippets.privacy, 'html')}
      {section(
        'Source maps',
        'Upload the maps of each release from CI, with an API key that can ingest: stack traces then read as your source. Keep the .map files off your public server.',
        snippets.sourceMaps,
        'bash',
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileCode2 className="h-4 w-4" aria-hidden="true" />
            Uploaded source maps
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sourceMaps.error && <Notice tone="error">{errorMessageOf(sourceMaps.error)}</Notice>}
          {sourceMaps.data && sourceMaps.data.length === 0 && <p className="text-sm text-muted-foreground">No source maps uploaded yet.</p>}
          {sourceMaps.data && sourceMaps.data.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Release</TableHead>
                  <TableHead>File</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Uploaded</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sourceMaps.data.map((sourceMap) => (
                  <TableRow key={sourceMap.id}>
                    <TableCell className="font-mono text-sm">{sourceMap.release}</TableCell>
                    <TableCell className="font-mono text-sm">{sourceMap.fileUrl}</TableCell>
                    <TableCell>{formatBytes(sourceMap.sizeBytes)}</TableCell>
                    <TableCell>{timeAgo(sourceMap.uploadedAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
