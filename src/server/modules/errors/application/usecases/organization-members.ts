import type { AssigneeView } from '../dto/error-groups-dto.js';

/** The people error groups can be assigned to: the members of the organization of the project. */
export interface OrganizationMembers {
  of(organizationId: string): Promise<AssigneeView[]>;
}
