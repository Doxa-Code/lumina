import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { Eye, PencilLine } from 'lucide-react';
import { AuthShell } from '../../components/layout/auth-shell';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { Notice } from '../../components/ui/notice';
import { errorMessageOf } from '../../lib/error-messages';
import { authorizationRequestFrom, loginPathFor } from '../../lib/oauth-authorization';
import { trpc } from '../../lib/trpc';
import { useAuthStore } from '../../stores/authStore';

/**
 * The OAuth authorization endpoint of the MCP server: an app (Claude, an IDE) sent the user here to ask for access
 * to Tracklime. The user signs in if needed, sees who asks and for what, and allows or denies; either way the
 * browser goes back to the app.
 */
export function OAuthConsentPage() {
  const { token, user, logout } = useAuthStore();
  const location = useLocation();
  const [query] = useSearchParams();
  const request = useMemo(() => authorizationRequestFrom(query), [query]);
  const review = trpc.mcp.reviewAuthorization.useQuery(request, { enabled: !!token, retry: false });
  const [allowChanges, setAllowChanges] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const goBackToApp = ({ redirectTo }: { redirectTo: string }) => {
    setLeaving(true);
    window.location.assign(redirectTo);
  };
  const approve = trpc.mcp.approveAuthorization.useMutation({ onSuccess: goBackToApp });
  const deny = trpc.mcp.denyAuthorization.useMutation({ onSuccess: goBackToApp });

  // A session that ended (expired, or a password change) signs the user out, and back in to answer.
  const sessionEnded = review.error?.data?.code === 'UNAUTHORIZED';
  useEffect(() => {
    if (sessionEnded) logout();
  }, [sessionEnded, logout]);

  if (!token) return <Navigate to={loginPathFor(`${location.pathname}${location.search}`)} replace />;
  if (sessionEnded) return null;

  const answering = approve.isPending || deny.isPending || leaving;
  const asksToWrite = review.data?.scopes.includes('write') ?? false;
  const answerError = approve.error ?? deny.error;

  return (
    <AuthShell
      title={review.data ? `Connect ${review.data.clientName} to Tracklime` : 'Connect an app to Tracklime'}
      description={user ? `Signed in as ${user.email}` : undefined}
    >
      {review.isLoading && <p className="text-sm text-muted-foreground">Checking the request…</p>}
      {review.error && <Notice tone="error">{errorMessageOf(review.error)}</Notice>}
      {review.data && (
        <div className="space-y-5">
          <p className="text-sm">
            <strong>{review.data.clientName}</strong> wants to use Tracklime as you, through MCP. It will reach every organization and project you can.
          </p>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-3">
              <Eye className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="font-medium">See your data</span>
                <span className="block text-muted-foreground">Traces, logs, metrics, error groups, alerts, dashboards, deployments, uptime and end users.</span>
              </span>
            </li>
            {asksToWrite && (
              <li>
                <label className="flex cursor-pointer gap-3">
                  <Checkbox checked={allowChanges} onChange={() => setAllowChanges(!allowChanges)} className="mt-0.5" />
                  <span>
                    <span className="flex items-center gap-1.5 font-medium">
                      <PencilLine className="h-3.5 w-3.5" aria-hidden /> Make changes
                    </span>
                    <span className="block text-muted-foreground">
                      Create and edit alerts, dashboards, runbooks and incidents, resolve or assign errors, and manage projects and members.
                    </span>
                  </span>
                </label>
              </li>
            )}
          </ul>
          <p className="text-xs text-muted-foreground">
            You will go back to <span className="font-mono">{new URL(review.data.redirectUri).host || review.data.redirectUri}</span>. You can disconnect it at any time in Settings → Connected apps.
          </p>
          {answerError && <Notice tone="error">{errorMessageOf(answerError)}</Notice>}
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" disabled={answering} onClick={() => deny.mutate(request)}>
              Deny
            </Button>
            <Button
              className="flex-1"
              disabled={answering}
              onClick={() => approve.mutate({ request, grantedScopes: allowChanges && asksToWrite ? ['read', 'write'] : ['read'] })}
            >
              {approve.isPending || leaving ? 'Connecting…' : 'Allow'}
            </Button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
