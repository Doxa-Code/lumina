import React, { useState } from 'react';
import {
  BarChart3,
  LineChart,
  Activity,
  FileText,
  AlertTriangle,
  Terminal,
  Hash,
} from 'lucide-react';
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
import { WidgetConfigFields } from './widget-config-fields';
import type { WidgetConfig, WidgetType } from './widget-content';
import { newQueryWidgetConfig } from './widget-query-form';

interface WidgetOption {
  id: WidgetType;
  name: string;
  description: string;
  icon: React.ReactNode;
  category: 'metrics' | 'traces' | 'logs' | 'alerts' | 'other';
}

const WIDGET_TYPES: WidgetOption[] = [
  {
    id: 'query',
    name: 'Query',
    description: 'Chart a calculation over traces, logs or metrics, with filters and group by',
    icon: <BarChart3 className="h-5 w-5" />,
    category: 'other',
  },
  {
    id: 'metric_timeseries',
    name: 'Metric Timeseries',
    description: 'Line or area chart showing metric values over time',
    icon: <LineChart className="h-5 w-5" />,
    category: 'metrics',
  },
  {
    id: 'metric_stat',
    name: 'Metric Stat',
    description: 'Big number display with sparkline and trend',
    icon: <Hash className="h-5 w-5" />,
    category: 'metrics',
  },
  {
    id: 'trace_list',
    name: 'Recent Traces',
    description: 'List of recent traces with latency and status',
    icon: <Activity className="h-5 w-5" />,
    category: 'traces',
  },
  {
    id: 'log_stream',
    name: 'Log Stream',
    description: 'Live stream of recent log entries',
    icon: <Terminal className="h-5 w-5" />,
    category: 'logs',
  },
  {
    id: 'alert_list',
    name: 'Active Alerts',
    description: 'List of active and recent alerts',
    icon: <AlertTriangle className="h-5 w-5" />,
    category: 'alerts',
  },
  {
    id: 'markdown',
    name: 'Markdown',
    description: 'Custom markdown content for notes and documentation',
    icon: <FileText className="h-5 w-5" />,
    category: 'other',
  },
];

interface WidgetPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (widget: { type: WidgetType; title: string; config: WidgetConfig }) => void;
}

export function WidgetPicker({ open, onOpenChange, onSelect }: WidgetPickerProps) {
  const [selectedType, setSelectedType] = useState<WidgetType | null>(null);
  const [widgetTitle, setWidgetTitle] = useState('');
  const [widgetConfig, setWidgetConfig] = useState<WidgetConfig>({});

  const handleSelect = () => {
    if (!selectedType) return;

    onSelect({ type: selectedType, title: widgetTitle, config: widgetConfig });

    // Reset
    setSelectedType(null);
    setWidgetTitle('');
    setWidgetConfig({});
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={selectedType === 'markdown' || selectedType === 'query' ? 'max-w-3xl max-h-[90vh] overflow-y-auto' : 'max-w-2xl'}>
        <DialogHeader>
          <DialogTitle>Add Widget</DialogTitle>
          <DialogDescription>
            Choose a widget type and configure it for your dashboard
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Widget Type Selection */}
          {!selectedType ? (
            <div className="grid grid-cols-2 gap-3">
              {WIDGET_TYPES.map((type) => (
                <button
                  key={type.id}
                  onClick={() => {
                    setSelectedType(type.id);
                    setWidgetConfig(type.id === 'query' ? newQueryWidgetConfig() : {});
                  }}
                  className="p-4 border-2 border-border rounded hover:border-primary hover:bg-primary/5 transition-colors text-left"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded bg-primary/10 text-primary">
                      {type.icon}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-sm mb-1">{type.name}</h4>
                      <p className="text-xs text-muted-foreground">
                        {type.description}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedType(null)}
              >
                ← Back to widget types
              </Button>

              {selectedType !== 'markdown' && (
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

              <WidgetConfigFields type={selectedType} config={widgetConfig} onChange={setWidgetConfig} />

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSelect} disabled={selectedType !== 'markdown' && !widgetTitle.trim()}>
                  Add Widget
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
