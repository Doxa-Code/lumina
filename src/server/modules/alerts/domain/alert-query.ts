import { DATASET_FIELDS, isAttributeField, type AlertDataset, type AlertQueryDefinition } from '../../../../shared/alert-definition.js';
import { type Either, left, right } from '../../../../shared/either.js';
import {
  AlertCalculationFieldNotNumericError,
  AlertCalculationFieldRequiredError,
  AlertFieldUnknownError,
  type AlertDefinitionError,
} from './alert-errors.js';

const isFieldOf = (dataset: AlertDataset, field: string) => DATASET_FIELDS[dataset].columns.includes(field) || isAttributeField(field);

/** A column holds numbers when the dataset says so; an attribute may hold them, and events whose attribute does not count as having none. */
const isNumericFieldOf = (dataset: AlertDataset, field: string) => DATASET_FIELDS[dataset].numeric.includes(field) || isAttributeField(field);

/**
 * A query an alert can run: every field it names is a field of its dataset, and its calculation folds a field that
 * holds numbers (count folds none, so a field given to it is dropped).
 */
export function validateAlertQuery(query: AlertQueryDefinition): Either<AlertDefinitionError, AlertQueryDefinition> {
  const { dataset, calculation } = query;
  const named = [...query.filters.map((filter) => filter.field), ...query.groupBy];
  const unknown = named.find((field) => !isFieldOf(dataset, field));
  if (unknown !== undefined) return left(new AlertFieldUnknownError(unknown, dataset));

  if (calculation.operator === 'count') return right({ ...query, calculation: { operator: 'count', field: null } });
  if (!calculation.field) return left(new AlertCalculationFieldRequiredError());
  if (!isFieldOf(dataset, calculation.field)) return left(new AlertFieldUnknownError(calculation.field, dataset));
  if (!isNumericFieldOf(dataset, calculation.field)) return left(new AlertCalculationFieldNotNumericError(calculation.field));
  return right(query);
}
