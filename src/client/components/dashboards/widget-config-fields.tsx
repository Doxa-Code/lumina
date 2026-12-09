import React from 'react';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { fieldTextOf } from '../../lib/field-text';
import type { WidgetConfig, WidgetType } from './widget-content';
import { WidgetQueryFields } from './widget-query-fields';

interface WidgetConfigFieldsProps {
  type: WidgetType;
  config: WidgetConfig;
  onChange: (config: WidgetConfig) => void;
}

/** The widget types that have settings to fill in. */
export function hasConfigFields(type: WidgetType): boolean {
  return ['query', 'metric_timeseries', 'metric_stat', 'trace_list', 'log_stream', 'alert_list', 'markdown'].includes(type);
}

/** The settings of one widget type, shared by the dialog that adds a widget and the one that configures it. */
export function WidgetConfigFields({ type, config, onChange }: WidgetConfigFieldsProps) {
  const text = (key: string, label: string, placeholder: string) => (
    <div className="space-y-2">
      <Label htmlFor={key}>{label}</Label>
      <Input
        id={key}
        value={fieldTextOf(config[key])}
        onChange={(e) => onChange({ ...config, [key]: e.target.value })}
        placeholder={placeholder}
      />
    </div>
  );

  const limit = (fallback: number, max: number) => (
    <div className="space-y-2">
      <Label htmlFor="limit">Limit</Label>
      <Input
        id="limit"
        type="number"
        value={Number(config.limit) || fallback}
        onChange={(e) => onChange({ ...config, limit: parseInt(e.target.value) })}
        min={1}
        max={max}
      />
    </div>
  );

  switch (type) {
    case 'query':
      return <WidgetQueryFields config={config} onChange={onChange} />;

    case 'metric_timeseries':
      return (
        <div className="space-y-4">
          {text('metricName', 'Metric Name', 'e.g., http.server.duration')}
          <div className="space-y-2">
            <Label htmlFor="aggregation">Aggregation</Label>
            <Select
              value={fieldTextOf(config.aggregation) || 'avg'}
              onValueChange={(value) => onChange({ ...config, aggregation: value })}
            >
              <SelectTrigger id="aggregation">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="avg">Average</SelectItem>
                <SelectItem value="sum">Sum</SelectItem>
                <SelectItem value="min">Min</SelectItem>
                <SelectItem value="max">Max</SelectItem>
                <SelectItem value="count">Count</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      );

    case 'metric_stat':
      return (
        <div className="space-y-4">
          {text('metricName', 'Metric Name', 'e.g., http.server.active_requests')}
          {text('unit', 'Unit (Optional)', 'e.g., ms, req/s, %')}
        </div>
      );

    case 'trace_list':
      return (
        <div className="space-y-4">
          {text('serviceName', 'Service Name (Optional)', 'Filter by service name')}
          {limit(20, 100)}
        </div>
      );

    case 'log_stream':
      return (
        <div className="space-y-4">
          {text('serviceName', 'Service Name (Optional)', 'Filter by service name')}
          {limit(50, 1000)}
        </div>
      );

    case 'alert_list':
      return <div className="space-y-4">{limit(20, 100)}</div>;

    case 'markdown':
      return (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="content">Markdown Content</Label>
            <textarea
              id="content"
              className="w-full h-64 px-3 py-2 border-2 border-input bg-background font-mono text-sm rounded resize-y"
              value={fieldTextOf(config.content)}
              onChange={(e) => onChange({ ...config, content: e.target.value })}
              placeholder="# Title&#10;&#10;Your markdown content here...&#10;&#10;Supports GFM:&#10;- [ ] Task lists&#10;- Tables&#10;- ~~Strikethrough~~"
            />
          </div>
        </div>
      );

    default:
      return null;
  }
}
