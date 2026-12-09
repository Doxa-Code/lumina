import { EMPTY_ALERT_DRAFT, draftUrlOf } from '../alerts/alert-draft';
import type { DashboardWidget } from './widget-content';

/**
 * The alert page, opened on a new alert that watches the query of a query widget: the threshold, the window and
 * the channels are chosen there, with the check that shows what the alert would see.
 */
export function widgetAlertPathOf(widget: Pick<DashboardWidget, 'type' | 'title' | 'config'>): string | null {
  const { query } = widget.config;
  if (widget.type !== 'query' || !query) return null;
  return draftUrlOf({ ...EMPTY_ALERT_DRAFT, name: widget.title || EMPTY_ALERT_DRAFT.name, query });
}
