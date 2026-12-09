import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, PlugZap } from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { CodeBlock } from '../../components/ui/code-block';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { Notice } from '../../components/ui/notice';
import { PageHeader } from '../../components/ui/page-header';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { errorMessageOf } from '../../lib/error-messages';
import { type RouterOutputs, trpc } from '../../lib/trpc';
import { timeAgo } from '../../lib/utils';
import { MCP_PATH } from '../../../shared/mcp-paths';

type Connection = RouterOutputs['mcp']['connections'][number];

/** The address an MCP client connects to: the MCP server of this Tracklime. */
const mcpServerUrl = () => `${window.location.origin}${MCP_PATH}`;

/** The assistants and IDEs the user connected over MCP: how to connect one, and the ones connected, to revoke. */
export function ConnectedAppsPage() {
  const utils = trpc.useUtils();
  const connections = trpc.mcp.connections.useQuery();
  const [revoking, setRevoking] = useState<Connection | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Revoking shows at once; the connection comes back, with the error, if the server refuses.
  const revoke = trpc.mcp.revokeConnection.useMutation({
    onMutate: async ({ connectionId }) => {
      setError(null);
      await utils.mcp.connections.cancel();
      const previous = utils.mcp.connections.getData();
      utils.mcp.connections.setData(undefined, (list) => list?.filter((connection) => connection.id !== connectionId));
      return previous;
    },
    onError: (failure, _input, previous) => {
      if (previous) utils.mcp.connections.setData(undefined, previous);
      setError(errorMessageOf(failure));
    },
    onSettled: () => utils.mcp.connections.invalidate(),
  });

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        eyebrow={
          <Link to="/settings" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Settings
          </Link>
        }
        title="Connected apps"
        description="Assistants and IDEs you connected to Tracklime through MCP. They act as you, in every organization and project you can reach, with the access you allowed."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <PlugZap className="h-4 w-4" aria-hidden /> Connect an app
          </CardTitle>
          <CardDescription>
            Add this address as a remote MCP server in Claude (Settings → Connectors → Add custom connector), Claude Code, Cursor or any MCP client. The app opens
            Tracklime for you to sign in and allow it.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CodeBlock code={mcpServerUrl()} language="text" title="MCP server" />
          <CodeBlock code={`claude mcp add --transport http tracklime ${mcpServerUrl()}`} language="bash" title="Claude Code" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your connections</CardTitle>
          <CardDescription>Revoking a connection stops it at once: the app has to ask for access again.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <Notice tone="error">{error}</Notice>}
          {connections.isLoading && <p className="text-sm text-muted-foreground">Loading connections…</p>}
          {connections.error && <Notice tone="error">{errorMessageOf(connections.error)}</Notice>}
          {connections.data?.length === 0 && (
            <EmptyState icon={PlugZap} title="No connected apps" description="Apps you connect through MCP show up here, with when they last used Tracklime." />
          )}
          {connections.data && connections.data.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>App</TableHead>
                  <TableHead>Access</TableHead>
                  <TableHead>Connected</TableHead>
                  <TableHead>Last used</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {connections.data.map((connection) => (
                  <TableRow key={connection.id}>
                    <TableCell className="font-medium">{connection.clientName}</TableCell>
                    <TableCell>
                      <Badge tone={connection.scopes.includes('write') ? 'warning' : 'neutral'}>{connection.scopes.includes('write') ? 'Read and change' : 'Read only'}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{timeAgo(connection.createdAt)}</TableCell>
                    <TableCell className="text-muted-foreground">{connection.lastUsedAt ? timeAgo(connection.lastUsedAt) : 'Never'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setRevoking(connection)}>
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={`Revoke ${revoking?.clientName ?? 'this app'}?`}
        description="It stops reaching Tracklime at once. To use it again, connect it again from the app."
        confirmLabel="Revoke"
        variant="destructive"
        onConfirm={() => {
          if (revoking) revoke.mutate({ connectionId: revoking.id });
          setRevoking(null);
        }}
      />
    </div>
  );
}
