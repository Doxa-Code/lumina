import type { AlertDefinition } from '../../../../../shared/alert-definition.js';
import type { AlertState } from '../../domain/alert.js';
import type { CheckedGroup } from '../../domain/alert-check.js';

export interface AlertCheckSummary {
  checkedAt: Date;
  triggered: boolean;
  /** The value of the group that breached the threshold the most (or of the first group), null without groups. */
  value: number | null;
}

export interface AlertTransitionView {
  event: 'triggered' | 'resolved';
  at: Date;
  value: number | null;
}

/** An alert as its page shows it. */
export interface AlertView {
  id: string;
  definition: AlertDefinition;
  enabled: boolean;
  state: AlertState;
  lastCheckedAt: Date | null;
  lastTriggeredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  latestChecks: AlertCheckSummary[];
  history: AlertTransitionView[];
}

/** A check run on a definition that may not be saved yet: what it found and whether it would trigger. */
export interface AlertCheckPreview {
  from: Date;
  to: Date;
  triggered: boolean;
  groups: CheckedGroup[];
  series: Array<{ time: Date; values: Record<string, number> }>;
}

export interface CheckAlertInput {
  projectId: string;
  definition: AlertDefinition;
}

export interface SaveAlertInput {
  projectId: string;
  userId: string | null;
  /** Null creates an alert. */
  id: string | null;
  definition: AlertDefinition;
}

export interface GetAlertInput {
  projectId: string;
  id: string;
}

export interface AlertChecksRun {
  checked: number;
  triggered: number;
}
