import { parseAsStringLiteral, useQueryStates } from 'nuqs';
import { DASHBOARD_RANGES, DEFAULT_DASHBOARD_RANGE } from '../../../shared/dashboard-definition';

/** The period a dashboard shows lives in its address, so a shared link opens on the same period. */
export const dashboardSearchParams = {
  range: parseAsStringLiteral(DASHBOARD_RANGES).withDefault(DEFAULT_DASHBOARD_RANGE),
};

export const useDashboardSearchParams = () => useQueryStates(dashboardSearchParams);
