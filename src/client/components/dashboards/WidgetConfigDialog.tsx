import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { trpc } from '../../lib/trpc';
import { errorMessageOf } from '../../lib/error-messages';
import { WidgetConfigFields, hasConfigFields } from './widget-config-fields';
import type { DashboardWidget, WidgetConfig } from './widget-content';

interface WidgetConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dashboardId: string;
  widget: DashboardWidget;
}

export function WidgetConfigDialog({ open, onOpenChange, dashboardId, widget }: WidgetConfigDialogProps) {
  const utils = trpc.useUtils();
  const [widgetTitle, setWidgetTitle] = useState(widget.title || '');
  const [widgetConfig, setWidgetConfig] = useState<WidgetConfig>(widget.config);

  const changeWidgetMutation = trpc.dashboards.changeWidget.useMutation({
    onSuccess: () => {
      utils.dashboards.get.invalidate({ id: dashboardId });
      utils.dashboards.widgetData.invalidate({ dashboardId, widgetId: widget.id });
      onOpenChange(false);
    },
  });

  const handleSave = () => {
    changeWidgetMutation.mutate({
      dashboardId,
      widgetId: widget.id,
      title: widgetTitle,
      config: widgetConfig,
    });
  };

  const isMarkdown = widget.type === 'markdown';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={isMarkdown || widget.type === 'query' ? 'max-w-3xl max-h-[90vh] overflow-y-auto' : 'max-w-lg'}>
        <DialogHeader>
          <DialogTitle>Configure Widget</DialogTitle>
          <DialogDescription>
            Update the widget settings
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {widget.type !== 'markdown' && (
            <div className="space-y-2">
              <Label htmlFor="title">Widget Title</Label>
              <Input
                id="title"
                value={widgetTitle}
                onChange={(e) => setWidgetTitle(e.target.value)}
                placeholder="e.g., API Response Time"
              />
            </div>
          )}

          {hasConfigFields(widget.type) ? (
            <WidgetConfigFields type={widget.type} config={widgetConfig} onChange={setWidgetConfig} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Configuration not available for this widget type.
            </p>
          )}

          {changeWidgetMutation.error && <p className="text-sm text-destructive">{errorMessageOf(changeWidgetMutation.error)}</p>}

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={changeWidgetMutation.isPending}
            >
              {changeWidgetMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
