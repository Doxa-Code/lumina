import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellPlus, MoreVertical, Settings, Trash2 } from 'lucide-react';
import type { DashboardRange } from '../../../shared/dashboard-definition';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu';
import { ConfirmDialog } from '../ui/confirm-dialog';
import { trpc } from '../../lib/trpc';
import { errorMessageOf } from '../../lib/error-messages';
import { MetricTimeseriesWidget } from './widgets/MetricTimeseriesWidget';
import { MetricStatWidget } from './widgets/MetricStatWidget';
import { TraceListWidget } from './widgets/TraceListWidget';
import { LogStreamWidget } from './widgets/LogStreamWidget';
import { AlertListWidget } from './widgets/AlertListWidget';
import { MarkdownWidget } from './widgets/MarkdownWidget';
import { QueryWidget } from './widgets/query-widget';
import { WidgetConfigDialog } from './WidgetConfigDialog';
import { metricChartOf, statFormatOf, type DashboardWidget, type WidgetData } from './widget-content';
import { queryChartOf } from './widget-query-form';
import { widgetAlertPathOf } from './widget-alert';

interface WidgetContainerProps {
  dashboardId: string;
  widget: DashboardWidget;
  range: DashboardRange;
  isEditMode: boolean;
}

/** How often a widget reads its data again while the dashboard is open. */
const WIDGET_REFRESH_MS = 30_000;

export function WidgetContainer({ dashboardId, widget, range, isEditMode }: WidgetContainerProps) {
  const utils = trpc.useUtils();
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isRemoveDialogOpen, setIsRemoveDialogOpen] = useState(false);

  const { data, isLoading, error } = trpc.dashboards.widgetData.useQuery(
    { dashboardId, widgetId: widget.id, range },
    { refetchInterval: WIDGET_REFRESH_MS },
  );

  const removeWidgetMutation = trpc.dashboards.removeWidget.useMutation({
    onSettled: () => utils.dashboards.get.invalidate({ id: dashboardId }),
  });

  const alertPath = widgetAlertPathOf(widget);
  const isMarkdown = widget.type === 'markdown';
  const hasMenu = isEditMode || alertPath !== null;

  return (
    <Card className="h-full flex flex-col">
      {/* Hide header for markdown widgets unless in edit mode */}
      {(!isMarkdown || isEditMode) && (
        <CardHeader className={`flex-shrink-0 ${isMarkdown ? 'pb-1 pt-2' : 'pb-3'}`}>
          <div className="flex items-start justify-between">
            {!isMarkdown && (
              <div className="flex-1 min-w-0">
                <CardTitle className="text-sm truncate">{widget.title || 'Untitled Widget'}</CardTitle>
                {widget.description && <CardDescription className="text-xs truncate">{widget.description}</CardDescription>}
              </div>
            )}
            {isMarkdown && <div className="flex-1" />}
            {hasMenu && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 ml-2" aria-label={`Actions of ${widget.title || 'the widget'}`}>
                    <MoreVertical className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {alertPath && (
                    <DropdownMenuItem asChild>
                      <Link to={alertPath}>
                        <BellPlus className="h-3 w-3 mr-2" />
                        Create alert
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {isEditMode && (
                    <>
                      <DropdownMenuItem onClick={() => setIsConfigOpen(true)}>
                        <Settings className="h-3 w-3 mr-2" />
                        Configure
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setIsRemoveDialogOpen(true)} className="text-destructive">
                        <Trash2 className="h-3 w-3 mr-2" />
                        Remove
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </CardHeader>
      )}
      <CardContent className={`flex-1 min-h-0 overflow-auto ${isMarkdown && !isEditMode ? 'pt-4' : ''}`}>
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : error ? (
          <div className="flex items-center justify-center h-full text-center p-4">
            <div>
              <p className="text-sm text-destructive font-medium mb-1">Error loading widget</p>
              <p className="text-xs text-muted-foreground">{errorMessageOf(error)}</p>
            </div>
          </div>
        ) : data ? (
          <WidgetBody widget={widget} data={data} />
        ) : null}
      </CardContent>

      {/* Mounted only while open, so the form starts from the widget as it is each time. */}
      {isConfigOpen && <WidgetConfigDialog open={isConfigOpen} onOpenChange={setIsConfigOpen} dashboardId={dashboardId} widget={widget} />}

      <ConfirmDialog
        open={isRemoveDialogOpen}
        onOpenChange={setIsRemoveDialogOpen}
        title="Remove Widget"
        description="Are you sure you want to remove this widget?"
        confirmLabel="Remove"
        variant="destructive"
        onConfirm={() => removeWidgetMutation.mutate({ dashboardId, widgetId: widget.id })}
      />
    </Card>
  );
}

function WidgetBody({ widget, data }: { widget: DashboardWidget; data: WidgetData }) {
  switch (data.type) {
    case 'query':
      return widget.config.query ? <QueryWidget data={data} query={widget.config.query} chart={queryChartOf(widget.config)} /> : null;
    case 'metric_timeseries':
      return <MetricTimeseriesWidget points={data.points} chartType={metricChartOf(widget.config)} />;
    case 'metric_stat': {
      const { unit, format } = statFormatOf(widget.config);
      return <MetricStatWidget points={data.points} unit={unit} format={format} />;
    }
    case 'trace_list':
      return <TraceListWidget traces={data.traces} />;
    case 'log_stream':
      return <LogStreamWidget logs={data.logs} />;
    case 'alert_list':
      return <AlertListWidget alerts={data.alerts} />;
    case 'markdown':
      return <MarkdownWidget content={data.content} />;
  }
}
