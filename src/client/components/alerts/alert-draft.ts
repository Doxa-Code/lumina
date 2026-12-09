import {
  ALERT_DATASETS,
  CALCULATION_OPERATORS,
  DATASET_FIELDS,
  FILTER_OPERATORS,
  alertDefinitionSchema,
  calculationTextOf,
  type AlertDataset,
  type AlertDefinition,
  type AlertDefinitionInput,
  type CalculationOperator,
  type FilterOperator,
  type QueryFilter,
} from '../../../shared/alert-definition';

/** What the alert page edits: a whole definition, saved or not. */
export type AlertDraft = AlertDefinition;

export const EMPTY_ALERT_DRAFT: AlertDraft = {
  name: '',
  description: '',
  query: { dataset: 'traces', filters: [], calculation: { operator: 'count', field: null }, groupBy: [] },
  threshold: { operator: '>', value: 0 },
  windowMinutes: 60,
  frequencyMinutes: 10,
  channelIds: [],
  severity: 'warning',
};

/** The alert the errors page offers: any failed span, per service, checked every five minutes. */
export const ERRORS_ALERT_DRAFT: AlertDraft = {
  ...EMPTY_ALERT_DRAFT,
  name: 'New errors',
  description: 'Triggers when a service records failed spans',
  query: {
    dataset: 'traces',
    filters: [{ field: 'statusCode', operator: '=', value: 'ERROR' }],
    calculation: { operator: 'count', field: null },
    groupBy: ['serviceName'],
  },
  windowMinutes: 5,
  frequencyMinutes: 5,
};

const DRAFT_PARAM = 'draft';

/** The page that creates an alert, opened with the draft. */
export function draftUrlOf(draft: AlertDefinitionInput): string {
  return `/alerts/new?${DRAFT_PARAM}=${encodeURIComponent(JSON.stringify(draft))}`;
}

export const draftParamOf = (search: URLSearchParams) => search.get(DRAFT_PARAM);

/** The draft the address carries, completed with the defaults; the empty draft when there is none or it cannot be read. */
export function draftFromSearch(text: string | null): AlertDraft {
  if (!text) return EMPTY_ALERT_DRAFT;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return EMPTY_ALERT_DRAFT;
  }
  if (typeof parsed !== 'object' || parsed === null) return EMPTY_ALERT_DRAFT;
  const candidate = { ...EMPTY_ALERT_DRAFT, ...parsed };
  const draft = alertDefinitionSchema.safeParse(candidate);
  return draft.success ? draft.data : EMPTY_ALERT_DRAFT;
}

/** The query builder names some fields its own way. */
const BUILDER_FIELDS: Readonly<Record<AlertDataset, Readonly<Record<string, string>>>> = {
  traces: {},
  logs: {},
  metrics: { name: 'metricName', type: 'metricType' },
};
const BUILDER_ATTRIBUTE = 'attributes.';

/** The field of the alert query for a field of the query builder, or null when the builder field is a placeholder. */
function fieldOfBuilder(dataset: AlertDataset, field: string): string | null {
  if (field.startsWith(BUILDER_ATTRIBUTE)) {
    const key = field.slice(BUILDER_ATTRIBUTE.length);
    return key && key !== '*' ? `@${key}` : null;
  }
  const renamed = BUILDER_FIELDS[dataset][field] ?? field;
  return DATASET_FIELDS[dataset].columns.includes(renamed) ? renamed : null;
}

export interface BuilderQuery {
  dataSource: AlertDataset;
  aggregation: string;
  aggregationField: string;
  groupBy: readonly string[];
  filters: ReadonlyArray<{ field: string; operator: string; value: string }>;
}

const isOperator = (operator: string): operator is FilterOperator => (FILTER_OPERATORS as readonly string[]).includes(operator);
const isCalculation = (operator: string): operator is CalculationOperator => (CALCULATION_OPERATORS as readonly string[]).includes(operator);

/** The alert the "Notify me" of the query builder opens: the same data, filters, calculation and grouping. */
export function draftOfBuilderQuery(builder: BuilderQuery): AlertDraft {
  const dataset = builder.dataSource;
  const operator: CalculationOperator = isCalculation(builder.aggregation) ? builder.aggregation : 'count';
  const field = operator === 'count' ? null : fieldOfBuilder(dataset, builder.aggregationField);
  const numericField = field && (field.startsWith('@') || DATASET_FIELDS[dataset].numeric.includes(field)) ? field : null;
  const calculation = { operator, field: numericField };

  const filters: QueryFilter[] = builder.filters.flatMap((filter) => {
    const mapped = fieldOfBuilder(dataset, filter.field);
    return mapped && isOperator(filter.operator) ? [{ field: mapped, operator: filter.operator, value: filter.value }] : [];
  });
  const groupBy = builder.groupBy.flatMap((group) => {
    const mapped = fieldOfBuilder(dataset, group);
    return mapped ? [mapped] : [];
  });

  return {
    ...EMPTY_ALERT_DRAFT,
    name: `${calculationTextOf(calculation)} of ${dataset}`,
    query: { dataset, filters, calculation, groupBy },
  };
}

export const DATASET_OPTIONS: readonly AlertDataset[] = ALERT_DATASETS;

/** The columns a field picker offers: every column of the dataset, or only the ones holding numbers. */
export function fieldOptionsOf(dataset: AlertDataset, kind: 'any' | 'numeric'): readonly string[] {
  return kind === 'numeric' ? DATASET_FIELDS[dataset].numeric : DATASET_FIELDS[dataset].columns;
}

/** What to fix before the draft can be checked or saved; null when it can go to the server. */
export function invalidDraftMessageOf(draft: AlertDraft): string | null {
  if (!draft.name.trim()) return 'Give the alert a name.';
  if (draft.query.calculation.operator !== 'count' && !draft.query.calculation.field) return 'Choose the field the calculation reads.';
  if (!Number.isFinite(draft.threshold.value)) return 'The threshold must be a number.';
  if (draft.query.filters.some((filter) => !filter.field.trim())) return 'Choose the field of every filter.';
  return null;
}

/** A duration of the alert as the page writes it: minutes up to an hour, then hours, then days. */
export function durationTextOf(minutes: number): string {
  if (minutes % 1440 === 0) return minutes === 1440 ? '1 day' : `${minutes / 1440} days`;
  if (minutes > 60 && minutes % 60 === 0) return `${minutes / 60} hours`;
  return `${minutes} min`;
}

/** How long ago a check ran, as the strip of latest checks names it. */
export function checkLabelOf(checkedAt: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - checkedAt.getTime()) / 60_000);
  if (minutes < 1) return 'Now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

/** The group of a query that groups by nothing has no name: the chart and the table call it this. */
export const UNGROUPED = 'all';
export const groupNameOf = (group: string) => (group === '' ? UNGROUPED : group);

export interface ChartRow {
  time: number;
  [group: string]: number;
}

/** The rows of the chart (one per slice, a column per group) and its groups, in the order the table lists them. */
export function chartOf(
  series: ReadonlyArray<{ time: Date; values: Record<string, number> }>,
  tableOrder: readonly string[],
): { groups: string[]; rows: ChartRow[] } {
  const drawn = new Set(series.flatMap((point) => Object.keys(point.values)));
  const groups = tableOrder.filter((group) => drawn.has(group)).map(groupNameOf);
  const rows = series.map((point) => {
    const row: ChartRow = { time: point.time.getTime() };
    for (const [group, value] of Object.entries(point.values)) row[groupNameOf(group)] = value;
    return row;
  });
  return { groups, rows };
}

const ROUND_STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** Where the value axis of the alert chart ends: the first round number at least a tenth past the largest value. */
export function axisEndOf(largest: number): number {
  const padded = Math.abs(largest) * 1.1;
  if (padded === 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(padded));
  const step = ROUND_STEPS.find((candidate) => candidate * magnitude >= padded) ?? 10;
  return Number((step * magnitude).toPrecision(12));
}
