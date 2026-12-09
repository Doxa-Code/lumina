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
  /**
   * Inserts the alert, or updates its definition when it already exists. Its state and whether it is enabled are
   * left as stored: checks write the state, and enabling or disabling is done on its own.
   */
  save(alert: Alert): Promise<void>;
  /**
   * Records the check and the state the alert reached with it, leaving its definition as stored, but only when the
   * stored alert was last checked at `checkedBefore`, as the checker read it. Returns false when another checker
   * recorded a check in between: that one stands, so the alert changes state and notifies once.
   */
  recordCheck(alert: Alert, check: AlertCheck, checkedBefore: Date | null): Promise<boolean>;
  /** The latest checks of the alert, newest first. */
  latestChecks(alertId: string, limit: number): Promise<AlertCheck[]>;
  recordTransition(alert: Alert, transition: AlertTransitionRecord): Promise<void>;
  /** The latest changes of state of the alert, newest first. */
  latestTransitions(alertId: string, limit: number): Promise<AlertTransitionRecord[]>;
}
