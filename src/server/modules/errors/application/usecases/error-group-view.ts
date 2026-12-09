import type { ErrorGroup } from '../../domain/error-group.js';
import type { ErrorGroupView } from '../dto/error-groups-dto.js';

export const errorGroupViewOf = (group: ErrorGroup, histogram: number[]): ErrorGroupView => ({
  id: group.id,
  title: group.title,
  type: group.type,
  services: [...group.services],
  eventCount: group.eventCount,
  firstSeenAt: group.firstSeenAt,
  lastSeenAt: group.lastSeenAt,
  status: group.status,
  assigneeId: group.assigneeId,
  histogram,
});
