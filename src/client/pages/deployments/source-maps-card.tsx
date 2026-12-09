import { FileCode2 } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { errorMessageOf } from '../../lib/error-messages';
import { formatBytes, timeAgo } from '../../lib/utils';
import { BROWSER_SDK_PATH } from '../../lib/app-paths';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Notice } from '../../components/ui/notice';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';

/** The source maps uploaded for each release, that turn browser stack traces back into source. */
export function SourceMapsCard() {
  const { currentProject } = useProjectStore();
  const sourceMaps = trpc.browser.sourceMaps.useQuery(undefined, { enabled: !!currentProject });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FileCode2 className="h-4 w-4" aria-hidden="true" />
          Uploaded source maps
        </CardTitle>
      </CardHeader>
      <CardContent>
        {sourceMaps.error && <Notice tone="error">{errorMessageOf(sourceMaps.error)}</Notice>}
        {sourceMaps.data && sourceMaps.data.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No source maps uploaded yet.{' '}
            <a className="text-primary hover:underline" href={BROWSER_SDK_PATH} target="_blank" rel="noopener noreferrer">
              How to upload them from CI
            </a>
          </p>
        )}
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
                  <TableCell className="text-sm">{sourceMap.release}</TableCell>
                  <TableCell className="text-sm">{sourceMap.fileUrl}</TableCell>
                  <TableCell>{formatBytes(sourceMap.sizeBytes)}</TableCell>
                  <TableCell>{timeAgo(sourceMap.uploadedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
