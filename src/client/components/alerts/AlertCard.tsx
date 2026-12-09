import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Trash2, BellOff, Bell, Clock } from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { ConfirmDialog } from '../ui/confirm-dialog';
import { AlertStatusBadge } from './AlertStatusBadge';
import type { AlertSeverity } from '../../../shared/alert-definition';
import type { RouterOutputs } from '../../lib/trpc';
import { timeAgo } from '../../lib/utils';

/** An alert as the list shows it. */
type AlertSummary = RouterOutputs['alerts']['list'][number];

interface AlertCardProps {
  alert: AlertSummary;
  onDelete?: (alertId: string) => void;
  onToggleEnabled?: (alertId: string, enabled: boolean) => void;
}

const SEVERITY_CONFIG: Record<
  AlertSeverity,
  { bgClass: string; textClass: string; icon: typeof AlertTriangle }
> = {
  critical: {
    bgClass: 'bg-destructive/10',
    textClass: 'text-destructive',
    icon: AlertTriangle,
  },
  warning: {
    bgClass: 'bg-warning/10',
    textClass: 'text-warning',
    icon: AlertTriangle,
  },
  info: {
    bgClass: 'bg-blue-500/10',
    textClass: 'text-blue-500',
    icon: AlertTriangle,
  },
};

export function AlertCard({
  alert,
  onDelete,
  onToggleEnabled,
}: AlertCardProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const severityConfig = SEVERITY_CONFIG[alert.severity];
  const SeverityIcon = severityConfig.icon;

  const handleDelete = async () => {
    if (!onDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(alert.id);
    } finally {
      setIsDeleting(false);
      setIsDeleteDialogOpen(false);
    }
  };

  return (
    <Card className="hover:border-primary/50 transition-colors">
      <CardContent className="pt-6">
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <Link
                  to={`/alerts/${alert.id}`}
                  className="text-base font-semibold hover:text-primary transition-colors truncate"
                >
                  {alert.name}
                </Link>
                {!alert.enabled && (
                  <span className="text-xs px-2 py-0.5 rounded bg-gray-500/10 text-gray-500">
                    DISABLED
                  </span>
                )}
              </div>
              {alert.description && (
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {alert.description}
                </p>
              )}
            </div>
            <AlertStatusBadge state={alert.state} />
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className={`flex items-center gap-1.5 px-2 py-1 rounded ${severityConfig.bgClass} ${severityConfig.textClass}`}>
              <SeverityIcon className="h-3 w-3" />
              {alert.severity.toUpperCase()}
            </span>
            {alert.lastTriggeredAt && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Last triggered {timeAgo(alert.lastTriggeredAt)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2">
            {onToggleEnabled && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onToggleEnabled(alert.id, !alert.enabled)}
              >
                {alert.enabled ? (
                  <>
                    <BellOff className="h-3 w-3 mr-1" />
                    Disable
                  </>
                ) : (
                  <>
                    <Bell className="h-3 w-3 mr-1" />
                    Enable
                  </>
                )}
              </Button>
            )}
            {onDelete && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsDeleteDialogOpen(true)}
                disabled={isDeleting}
              >
                <Trash2 className="h-3 w-3 mr-1" />
                {isDeleting ? 'Deleting...' : 'Delete'}
              </Button>
            )}
          </div>
        </div>
      </CardContent>

      <ConfirmDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        title="Delete Alert"
        description={`Are you sure you want to delete "${alert.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
        isLoading={isDeleting}
      />
    </Card>
  );
}
