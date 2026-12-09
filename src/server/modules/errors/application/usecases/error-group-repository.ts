import type { ErrorGroupSort, ErrorGroupStatus } from '../../../../../shared/error-groups.js';
import type { ErrorGroup } from '../../domain/error-group.js';

/** Which error groups of a project to list, and which slice of them. */
export interface ErrorGroupCriteria {
  status: ErrorGroupStatus;
  /** Only groups seen in this service; null for every service. */
  service: string | null;
  /** Only groups whose title contains this text, case ignored; empty for any title. */
  search: string;
  sort: ErrorGroupSort;
  offset: number;
  limit: number;
}

export interface ErrorGroupRepository {
  /** Every error group of the project. */
  allOf(projectId: string): Promise<ErrorGroup[]>;
  /** The groups of the project with these ids; ids of other projects or of no group are left out. */
  findByIds(projectId: string, ids: readonly string[]): Promise<ErrorGroup[]>;
  /** One page of the groups that meet the criteria, and how many meet them in all. */
  list(projectId: string, criteria: ErrorGroupCriteria): Promise<{ groups: ErrorGroup[]; total: number }>;
  countByStatus(projectId: string): Promise<Record<ErrorGroupStatus, number>>;
  /** The services the groups of the project were seen in, sorted. */
  servicesOf(projectId: string): Promise<string[]>;
  /** Stores groups just opened. */
  add(groups: readonly ErrorGroup[]): Promise<void>;
  /**
   * Stores only what the occurrences tell of existing groups (events, first and last seen, services), so a
   * change people made meanwhile (status, assignee) is kept, and a group removed meanwhile does not come back.
   */
  recordEvents(groups: readonly ErrorGroup[]): Promise<void>;
  /** Stores existing groups as they are now. */
  save(groups: readonly ErrorGroup[]): Promise<void>;
  remove(projectId: string, ids: readonly string[]): Promise<void>;
}
