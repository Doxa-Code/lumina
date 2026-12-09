import type { StatusComponent } from '../../../application/dto/status-page-dto.js';
import type { StatusComponents } from '../../../application/usecases/status-page-ports.js';
import type { ListUptimeMonitors } from '../../../../uptime/application/usecases/list-uptime-monitors.js';

/** The components of a status page are the uptime monitors marked to be shown, with 90 days of history. */
export class UptimeStatusComponents implements StatusComponents {
  constructor(private readonly listUptimeMonitors: ListUptimeMonitors) {}

  async componentsOf(projectId: string): Promise<StatusComponent[]> {
    const monitors = await this.listUptimeMonitors.execute({ projectId, days: 90, onlyShownOnStatusPage: true });
    return monitors.map(({ name, state, uptime, dailyUptime }) => ({ name, state, uptime, dailyUptime }));
  }
}
