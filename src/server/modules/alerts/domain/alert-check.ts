import type { AlertThreshold, CalculationOperator } from '../../../../shared/alert-definition.js';

/** What the query of an alert calculated for one group; the group is empty when the query groups by nothing. */
export interface GroupValue {
  group: string;
  value: number;
}

export interface CheckedGroup extends GroupValue {
  breached: boolean;
}

export function isBreached(threshold: AlertThreshold, value: number): boolean {
  switch (threshold.operator) {
    case '>':
      return value > threshold.value;
    case '>=':
      return value >= threshold.value;
    case '<':
      return value < threshold.value;
    case '<=':
      return value <= threshold.value;
    case '=':
      return value === threshold.value;
    case '!=':
      return value !== threshold.value;
  }
}

/** How far past the threshold a value is: the larger, the worse. */
function overshoot(threshold: AlertThreshold, value: number): number {
  const below = threshold.operator === '<' || threshold.operator === '<=';
  return below ? threshold.value - value : Math.abs(value - threshold.value);
}

/**
 * One run of an alert: the value of each group over the window, compared to the threshold.
 * It triggers when any group breaches the threshold, and passes otherwise.
 */
export class AlertCheck {
  private constructor(
    readonly checkedAt: Date,
    readonly groups: readonly CheckedGroup[],
    /** The value of the group that breached the threshold the most; of the first group when none did; null without groups. */
    readonly worstValue: number | null,
  ) {}

  /**
   * Compares the values the query found to the threshold. When the query found no events, a count is zero (so an
   * alert can fire on silence) and any other calculation has no value, so nothing breaches.
   */
  static of(threshold: AlertThreshold, calculation: CalculationOperator, values: readonly GroupValue[], checkedAt: Date): AlertCheck {
    const found = values.length === 0 && calculation === 'count' ? [{ group: '', value: 0 }] : values;
    const groups = found.map(({ group, value }) => ({ group, value, breached: isBreached(threshold, value) }));
    const breached = groups.filter((group) => group.breached);
    const worst = breached.reduce<CheckedGroup | undefined>(
      (current, group) => (current === undefined || overshoot(threshold, group.value) > overshoot(threshold, current.value) ? group : current),
      undefined,
    );
    return new AlertCheck(checkedAt, groups, (worst ?? groups[0])?.value ?? null);
  }

  static restore(checkedAt: Date, groups: readonly CheckedGroup[], worstValue: number | null): AlertCheck {
    return new AlertCheck(checkedAt, groups, worstValue);
  }

  get triggered(): boolean {
    return this.groups.some((group) => group.breached);
  }
}
