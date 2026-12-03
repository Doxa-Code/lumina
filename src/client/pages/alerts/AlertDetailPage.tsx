import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Edit,
  Trash2,
  BellOff,
  Bell,
  CheckCircle,
  Clock,
  AlertTriangle,
  TrendingUp,
  Activity,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { trpc } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { AlertStatusBadge } from '../../components/alerts/AlertStatusBadge';
import { CreateAlertDialog } from '../../components/alerts/CreateAlertDialog';
import { alertChangesOf, type AlertDetails, type AlertForm, type AlertSeverity } from '../../components/alerts/alert-form';
import { channelNamesOf, queryTextOf, thresholdTextOf } from '../../components/alerts/alert-text';
import { timeAgo } from '../../lib/utils';

type AlertEvent = AlertDetails['history'][number];

const SEVERITY_COLORS: Record<AlertSeverity, string> = {
  critical: 'text-red-500',
  warning: 'text-yellow-500',
  info: 'text-blue-500',
};

const EVENT_STYLES: Record<AlertEvent['event'], { icon: typeof AlertTriangle; boxClass: string; iconClass: string }> = {
  triggered: { icon: AlertTriangle, boxClass: 'bg-red-500/10', iconClass: 'text-red-500' },
  resolved: { icon: TrendingUp, boxClass: 'bg-green-500/10', iconClass: 'text-green-500' },
  acknowledged: { icon: CheckCircle, boxClass: 'bg-blue-500/10', iconClass: 'text-blue-500' },
  silenced: { icon: BellOff, boxClass: 'bg-gray-500/10', iconClass: 'text-gray-500' },
};

export function AlertDetailPage() {
  const { alertId } = useParams<{ alertId: string }>();
  const navigate = useNavigate();
  const { currentProject } = useProjectStore();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const utils = trpc.useUtils();

  // Fetch alert details, with the history of its events
  const { data: alert, isLoading } = trpc.alerts.get.useQuery(
    { id: alertId! },
    { enabled: !!currentProject && !!alertId }
  );

  // Fetch available channels
  const { data: channels } = trpc.alerts.listChannels.useQuery({}, {
    enabled: !!currentProject,
  });

  // Mutations
  const refreshAlert = () => {
    utils.alerts.get.invalidate({ id: alertId });
    utils.alerts.list.invalidate();
    utils.alerts.stats.invalidate();
  };

  const updateMutation = trpc.alerts.update.useMutation({ onSuccess: refreshAlert });
  const enableMutation = trpc.alerts.enable.useMutation({ onSuccess: refreshAlert });
  const disableMutation = trpc.alerts.disable.useMutation({ onSuccess: refreshAlert });

  const deleteMutation = trpc.alerts.delete.useMutation({
    onSuccess: () => {
      navigate('/alerts');
    },
  });

  const handleDelete = async () => {
    await deleteMutation.mutateAsync({ id: alertId! });
  };

  if (!currentProject) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Select a project to view alert details</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 bg-muted rounded animate-pulse" />
          <div className="flex-1">
            <div className="h-8 w-64 bg-muted rounded animate-pulse mb-2" />
            <div className="h-4 w-96 bg-muted rounded animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="pt-6 animate-pulse">
                <div className="h-6 w-24 bg-muted rounded mb-2" />
                <div className="h-4 w-32 bg-muted rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!alert) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
          <h3 className="font-medium mb-2">Alert not found</h3>
          <p className="text-sm text-muted-foreground mb-4">
            This alert may have been deleted or you don't have access to it
          </p>
          <Link to="/alerts">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Alerts
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const handleUpdate = async (form: AlertForm) => {
    await updateMutation.mutateAsync(alertChangesOf(alert, form));
  };

  const handleToggleEnabled = async () => {
    const toggle = alert.enabled ? disableMutation : enableMutation;
    await toggle.mutateAsync({ id: alert.id });
  };

  const isToggling = enableMutation.isPending || disableMutation.isPending;
  const channelNames = channelNamesOf(alert.notificationChannelIds, channels ?? []);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-4 flex-1">
          <Link to="/alerts">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold">{alert.name}</h1>
              <AlertStatusBadge state={alert.state} />
              {!alert.enabled && (
                <span className="text-xs px-2 py-0.5 rounded bg-gray-500/10 text-gray-500">
                  DISABLED
                </span>
              )}
            </div>
            {alert.description && (
              <p className="text-muted-foreground">{alert.description}</p>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleToggleEnabled} disabled={isToggling}>
            {alert.enabled ? (
              <>
                <BellOff className="h-4 w-4 mr-2" />
                Disable
              </>
            ) : (
              <>
                <Bell className="h-4 w-4 mr-2" />
                Enable
              </>
            )}
          </Button>
          <CreateAlertDialog
            channels={channels?.map((c) => ({ id: c.id, name: c.name, type: c.type })) || []}
            onSubmit={handleUpdate}
            editAlert={alert}
            trigger={
              <Button variant="outline">
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </Button>
            }
          />
          <Button variant="outline" onClick={() => setIsDeleteDialogOpen(true)}>
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        title="Delete Alert"
        description={`Are you sure you want to delete "${alert.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground">Severity</div>
              <div className={`text-xl font-semibold ${SEVERITY_COLORS[alert.severity]}`}>
                {alert.severity.toUpperCase()}
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground">Threshold</div>
              <div className="text-xl font-semibold">{thresholdTextOf(alert)}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground">Last Triggered</div>
              <div className="text-xl font-semibold">
                {alert.lastTriggeredAt ? timeAgo(alert.lastTriggeredAt) : 'Never'}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-sm text-muted-foreground mb-1">Query</div>
              <code className="text-sm bg-muted px-2 py-1 rounded block font-mono">
                {queryTextOf(alert)}
              </code>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Notification Channel</div>
              <div className="text-sm">
                {channelNames.length > 0 ? channelNames.join(', ') : 'Not configured'}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Alert ID</div>
              <code className="text-xs bg-muted px-2 py-1 rounded block">
                {alert.id}
              </code>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Status</div>
              <div className="text-sm">
                {alert.enabled ? 'Enabled' : 'Disabled'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Event History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {alert.history.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No events recorded yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {alert.history.map((event) => {
                const style = EVENT_STYLES[event.event];
                const EventIcon = style.icon;

                return (
                  <div
                    key={event.id}
                    className="flex items-start gap-4 p-3 rounded border hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-shrink-0">
                      <div className={`p-2 rounded ${style.boxClass}`}>
                        <EventIcon className={`h-4 w-4 ${style.iconClass}`} />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-sm capitalize">
                          {event.event}
                        </span>
                        {event.value !== null && (
                          <span className="text-xs text-muted-foreground">
                            Value: {event.value}
                          </span>
                        )}
                      </div>
                      {event.message && (
                        <p className="text-sm text-muted-foreground">{event.message}</p>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground whitespace-nowrap">
                      {timeAgo(event.timestamp)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
