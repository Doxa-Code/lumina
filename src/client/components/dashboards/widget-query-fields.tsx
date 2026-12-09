import React from 'react';
import { QUERY_CHARTS, type QueryChart } from '../../../shared/dashboard-definition';
import { QueryCalculationFields, QuerySourceFields } from '../alerts/query-fields';
import { ChoiceSelect } from '../ui/choice-select';
import { FormField } from '../ui/form-field';
import type { WidgetConfig } from './widget-content';
import { queryChartOf, queryOf } from './widget-query-form';

const CHART_LABELS: Record<QueryChart, string> = { line: 'Line', area: 'Area', bar: 'Bars' };
const CHART_CHOICES = QUERY_CHARTS.map((chart) => ({ value: chart, label: CHART_LABELS[chart] }));

interface WidgetQueryFieldsProps {
  config: WidgetConfig;
  onChange: (config: WidgetConfig) => void;
}

/** The query a query widget charts (the same editor as the alert page) and how it is drawn. */
export function WidgetQueryFields({ config, onChange }: WidgetQueryFieldsProps) {
  const query = queryOf(config);
  const setQuery = (next: typeof query) => onChange({ ...config, query: next });

  return (
    <div className="space-y-4">
      <QuerySourceFields query={query} onChange={setQuery} />
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase text-muted-foreground">Value</span>
        <QueryCalculationFields query={query} onChange={setQuery} />
      </div>
      <FormField label="Chart">
        {(control) => <ChoiceSelect id={control.id} value={queryChartOf(config)} choices={CHART_CHOICES} onValueChange={(chart) => onChange({ ...config, chart })} />}
      </FormField>
    </div>
  );
}
