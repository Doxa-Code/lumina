import type { Alert } from '../../domain/alert.js';
import type { AlertCheck } from '../../domain/alert-check.js';

/** Tells the channels of an alert that it started firing. A channel that cannot be reached is reported, never thrown. */
export interface AlertNotifier {
  notify(alert: Alert, check: AlertCheck): Promise<void>;
}
