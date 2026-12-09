import type { Alert } from '../../domain/alert.js';
import type { AlertCheck } from '../../domain/alert-check.js';

/** A change of state the alert went through, as its history shows it. */
export interface AlertTransitionRecord {
  event: 'triggered' | 'resolved';
  at: Date;
  value: number | null;
}

export interface AlertRepository {
  findById(projectId: string, id: string): Promise<Alert | null>;
  /** The enabled alerts of every project: the scheduler picks the ones that are due. */
  findEnabled(): Promise<Alert[]>;
  /** Inserts the alert, or updates it when it already exists. */
  save(alert: Alert): Promise<void>;
  recordCheck(alertId: string, check: AlertCheck): Promise<void>;
  /** The latest checks of the alert, newest first. */
  latestChecks(alertId: string, limit: number): Promise<AlertCheck[]>;
  recordTransition(alert: Alert, transition: AlertTransitionRecord): Promise<void>;
  /** The latest changes of state of the alert, newest first. */
  latestTransitions(alertId: string, limit: number): Promise<AlertTransitionRecord[]>;
}
