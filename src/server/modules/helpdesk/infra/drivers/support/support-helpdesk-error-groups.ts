import type { GetErrorGroupBrief } from '../../../../support/application/usecases/get-error-group-brief.js';
import type { HelpdeskErrorGroups } from '../../../application/usecases/helpdesk-ports.js';
import type { HelpdeskErrorGroup } from '../../../domain/helpdesk-ticket-request.js';

/** The error group as the support module tells it: with its latest occurrence. */
export class SupportHelpdeskErrorGroups implements HelpdeskErrorGroups {
  constructor(private readonly getErrorGroupBrief: GetErrorGroupBrief) {}

  async find(projectId: string, errorGroupId: string): Promise<HelpdeskErrorGroup | null> {
    const brief = await this.getErrorGroupBrief.execute({ projectId, errorGroupId });
    return brief.ok ? brief.value : null;
  }
}
