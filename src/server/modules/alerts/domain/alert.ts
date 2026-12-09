import { MAX_ALERT_MINUTES, type AlertDefinition } from '../../../../shared/alert-definition.js';
import { type Either, left, right } from '../../../../shared/either.js';
import { AggregateRoot } from '../../../kernel/domain/aggregate-root.js';
import type { AlertCheck } from './alert-check.js';
import { AlertFrequencyOutOfRangeError, AlertWindowOutOfRangeError, type AlertDefinitionError } from './alert-errors.js';
import { validateAlertQuery } from './alert-query.js';

/** ok: the last check passed; firing: it triggered; pending and silenced come from the older alerting. */
export const ALERT_STATES = ['ok', 'pending', 'firing', 'silenced'] as const;
export type AlertState = (typeof ALERT_STATES)[number];

/** What a check changed in the alert: it started firing, it stopped, or nothing. */
export type AlertTransition = 'triggered' | 'resolved' | null;

/** The scheduler runs once a minute and may start a little before the minute: a check this early still counts as due. */
const DUE_TOLERANCE_MS = 5_000;
const MINUTE_MS = 60_000;

export interface AlertProps {
  id: string;
  projectId: string;
  definition: AlertDefinition;
  enabled: boolean;
  state: AlertState;
  lastCheckedAt: Date | null;
  lastTriggeredAt: Date | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const isInRange = (minutes: number) => Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_ALERT_MINUTES;

/** A definition an alert can hold: window and frequency in range and a query its dataset can run. */
export function validateAlertDefinition(definition: AlertDefinition): Either<AlertDefinitionError, AlertDefinition> {
  if (!isInRange(definition.windowMinutes)) return left(new AlertWindowOutOfRangeError(MAX_ALERT_MINUTES));
  if (!isInRange(definition.frequencyMinutes)) return left(new AlertFrequencyOutOfRangeError(MAX_ALERT_MINUTES));
  const query = validateAlertQuery(definition.query);
  return query.ok ? right({ ...definition, query: query.value }) : query;
}

/**
 * An alert: a query whose calculation is checked against a threshold over a window, as often as its frequency says,
 * notifying its channels when it starts firing.
 */
export class Alert extends AggregateRoot<string> {
  private constructor(private props: AlertProps) {
    super(props.id);
  }

  static create(input: {
    id: string;
    projectId: string;
    createdBy: string | null;
    definition: AlertDefinition;
    now: Date;
  }): Either<AlertDefinitionError, Alert> {
    const definition = validateAlertDefinition(input.definition);
    if (!definition.ok) return definition;
    return right(
      new Alert({
        id: input.id,
        projectId: input.projectId,
        definition: definition.value,
        enabled: true,
        state: 'ok',
        lastCheckedAt: null,
        lastTriggeredAt: null,
        createdBy: input.createdBy,
        createdAt: input.now,
        updatedAt: input.now,
      }),
    );
  }

  static reconstitute(props: AlertProps): Alert {
    return new Alert({ ...props });
  }

  get projectId(): string {
    return this.props.projectId;
  }

  get definition(): AlertDefinition {
    return this.props.definition;
  }

  get enabled(): boolean {
    return this.props.enabled;
  }

  get state(): AlertState {
    return this.props.state;
  }

  get lastCheckedAt(): Date | null {
    return this.props.lastCheckedAt;
  }

  get lastTriggeredAt(): Date | null {
    return this.props.lastTriggeredAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  snapshot(): AlertProps {
    return { ...this.props };
  }

  /** Replaces what the alert checks; its state stays until the next check. */
  define(definition: AlertDefinition, now: Date): Either<AlertDefinitionError, void> {
    const valid = validateAlertDefinition(definition);
    if (!valid.ok) return valid;
    this.props = { ...this.props, definition: valid.value, updatedAt: now };
    return right();
  }

  disable(): void {
    this.props = { ...this.props, enabled: false };
  }

  /** Whether the scheduler should check the alert now: it is enabled and its frequency has passed since the last check. */
  isDueAt(now: Date): boolean {
    if (!this.props.enabled) return false;
    if (this.props.lastCheckedAt === null) return true;
    const elapsed = now.getTime() - this.props.lastCheckedAt.getTime();
    return elapsed + DUE_TOLERANCE_MS >= this.props.definition.frequencyMinutes * MINUTE_MS;
  }

  /**
   * Takes in a check. The alert fires when a check triggers and resolves when one passes; a silenced alert only
   * records that it was checked.
   */
  record(check: AlertCheck): AlertTransition {
    const previous = this.props.state;
    this.props = { ...this.props, lastCheckedAt: check.checkedAt };
    if (previous === 'silenced') return null;

    if (check.triggered) {
      if (previous === 'firing') return null;
      this.props = { ...this.props, state: 'firing', lastTriggeredAt: check.checkedAt };
      return 'triggered';
    }
    this.props = { ...this.props, state: 'ok' };
    return previous === 'ok' ? null : 'resolved';
  }
}
