import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Plus, Info } from 'lucide-react';
import {
  CONDITION_OPTIONS,
  DATA_SOURCE_OPTIONS,
  EMPTY_ALERT_FORM,
  SEVERITY_OPTIONS,
  alertFormOf,
  optionValueOf,
  type AlertForm,
  type AlertSeverity,
  type EditableAlert,
} from './alert-form';

interface Channel {
  id: string;
  name: string;
  type: string;
}

interface CreateAlertDialogProps {
  channels?: Channel[];
  /** When given, the dialog edits this alert instead of creating one. */
  editAlert?: EditableAlert;
  onSubmit: (form: AlertForm) => void | Promise<void>;
  trigger?: React.ReactNode;
}

const SEVERITY_DOT: Record<AlertSeverity, string> = {
  critical: 'bg-red-500',
  warning: 'bg-yellow-500',
  info: 'bg-blue-500',
};

export function CreateAlertDialog({
  channels = [],
  editAlert,
  onSubmit,
  trigger,
}: CreateAlertDialogProps) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<AlertForm>(editAlert ? alertFormOf(editAlert) : EMPTY_ALERT_FORM);
  const isEditing = editAlert !== undefined;

  const handleOpenChange = (nextOpen: boolean) => {
    // An edit always starts from what the alert holds now, also after an edit that was cancelled.
    if (nextOpen && editAlert) setFormData(alertFormOf(editAlert));
    setOpen(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSubmit(formData);
      setOpen(false);
      if (!isEditing) setFormData(EMPTY_ALERT_FORM);
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitLabel = isEditing
    ? isSubmitting ? 'Saving...' : 'Save Changes'
    : isSubmitting ? 'Creating...' : 'Create Alert';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger || (
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Alert
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Alert' : 'Create Alert'}</DialogTitle>
          <DialogDescription>
            {isEditing ? 'Change what this alert monitors' : 'Configure an alert to monitor your telemetry data'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            {/* Alert Name */}
            <div className="space-y-2">
              <Label htmlFor="name">Alert Name *</Label>
              <Input
                id="name"
                placeholder="e.g., High Error Rate on API"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                placeholder="Brief description of what this alert monitors"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            {/* Data Source */}
            <div className="space-y-2">
              <Label htmlFor="dataSource">Data Source *</Label>
              <Select
                value={formData.dataSource}
                disabled={isEditing}
                onValueChange={(value) => {
                  const dataSource = optionValueOf(DATA_SOURCE_OPTIONS, value);
                  if (dataSource) setFormData({ ...formData, dataSource });
                }}
              >
                <SelectTrigger id="dataSource">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DATA_SOURCE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isEditing && (
                <p className="text-xs text-muted-foreground">
                  The data source of an alert cannot be changed
                </p>
              )}
            </div>

            {/* Conditional fields based on data source */}
            {formData.dataSource === 'metric' && (
              <div className="space-y-2">
                <Label htmlFor="metricName">Metric Name</Label>
                <Input
                  id="metricName"
                  placeholder="e.g., http.request.duration"
                  value={formData.metricName}
                  onChange={(e) => setFormData({ ...formData, metricName: e.target.value })}
                />
              </div>
            )}

            {/* Service Name */}
            <div className="space-y-2">
              <Label htmlFor="serviceName">Service (Optional)</Label>
              <Input
                id="serviceName"
                placeholder="e.g., api-gateway"
                value={formData.serviceName}
                onChange={(e) => setFormData({ ...formData, serviceName: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Leave empty to monitor all services
              </p>
            </div>

            {/* Condition and Threshold */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="conditionType">Condition *</Label>
                <Select
                  value={formData.conditionType}
                  onValueChange={(value) => {
                    const conditionType = optionValueOf(CONDITION_OPTIONS, value);
                    if (conditionType) setFormData({ ...formData, conditionType });
                  }}
                >
                  <SelectTrigger id="conditionType">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONDITION_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="threshold">
                  {formData.conditionType === 'change_percent' ? 'Change %' : 'Threshold Value'}
                </Label>
                <Input
                  id="threshold"
                  type="number"
                  placeholder="100"
                  value={formData.thresholdValue}
                  onChange={(e) => setFormData({ ...formData, thresholdValue: parseFloat(e.target.value) || 0 })}
                />
              </div>
            </div>

            {/* Severity */}
            <div className="space-y-2">
              <Label htmlFor="severity">Severity *</Label>
              <Select
                value={formData.severity}
                onValueChange={(value) => {
                  const severity = optionValueOf(SEVERITY_OPTIONS, value);
                  if (severity) setFormData({ ...formData, severity });
                }}
              >
                <SelectTrigger id="severity">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEVERITY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      <span className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${SEVERITY_DOT[option.value]}`} />
                        {option.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Notification Channel */}
            <div className="space-y-2">
              <Label htmlFor="channel">Notification Channel</Label>
              {channels.length === 0 ? (
                <div className="flex items-center gap-2 p-3 bg-muted rounded-md text-sm text-muted-foreground">
                  <Info className="h-4 w-4" />
                  <span>No channels configured. <a href="/alerts/channels" className="text-primary underline">Create one first</a></span>
                </div>
              ) : (
                <Select
                  value={formData.channelId}
                  onValueChange={(value) => setFormData({ ...formData, channelId: value })}
                >
                  <SelectTrigger id="channel">
                    <SelectValue placeholder="Select a channel (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {channels.map((channel) => (
                      <SelectItem key={channel.id} value={channel.id}>
                        <span className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground uppercase">{channel.type}</span>
                          {channel.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Enable immediately: an existing alert is enabled and disabled on its own page */}
            {!isEditing && (
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="enabled"
                  checked={formData.enabled}
                  onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="enabled" className="font-normal cursor-pointer">
                  Enable alert immediately
                </Label>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !formData.name}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
