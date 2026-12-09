import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { endUserPath } from '../../lib/app-paths';
import { errorMessageOf } from '../../lib/error-messages';
import { timeAgo } from '../../lib/utils';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { Notice } from '../../components/ui/notice';

/** Where the support team starts from a ticket: the end users seen lately, or one found by id or email. */
export function EndUsersPage() {
  const { currentProject } = useProjectStore();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const endUsers = trpc.support.endUsers.useQuery(undefined, { enabled: !!currentProject });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">End users</h1>
        <p className="text-muted-foreground">
          The people using your application, named by the enduser.id, user.id or user.email attributes of the telemetry.
        </p>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (identifier.trim()) navigate(endUserPath(identifier.trim()));
        }}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="End user id or email"
            placeholder="Open the timeline of an end user: id or email from the ticket"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            className="pl-9"
          />
        </div>
        <Button type="submit" disabled={identifier.trim() === ''}>
          Open timeline
        </Button>
      </form>

      {endUsers.error && <Notice tone="error">{errorMessageOf(endUsers.error)}</Notice>}

      <Card>
        {endUsers.isLoading ? (
          <CardContent className="py-12 text-center text-sm text-muted-foreground">Loading end users…</CardContent>
        ) : !endUsers.data || endUsers.data.length === 0 ? (
          <CardContent className="py-12 text-center">
            <Users className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <h3 className="font-medium">No end users in the last 7 days</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Set the enduser.id (or user.email) attribute on your spans, or call Tracklime.setUser in the browser SDK.
            </p>
          </CardContent>
        ) : (
          <ul className="divide-y">
            {endUsers.data.map((endUser) => (
              <li key={endUser.identifier}>
                <Link to={endUserPath(endUser.identifier)} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/50">
                  <span className="min-w-0 flex-1 truncate font-mono text-sm">{endUser.identifier}</span>
                  <span className="text-sm text-muted-foreground">{endUser.requestCount} requests</span>
                  {endUser.failedRequestCount > 0 && <Badge tone="danger">{endUser.failedRequestCount} failed</Badge>}
                  <span className="w-28 text-right text-xs text-muted-foreground">{timeAgo(endUser.lastSeenAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
