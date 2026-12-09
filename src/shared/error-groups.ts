import { z } from 'zod';

/** Where an error group stands: being worked on, set aside on purpose, or fixed. */
export const ERROR_GROUP_STATUSES = ['active', 'ignored', 'resolved'] as const;
export type ErrorGroupStatus = (typeof ERROR_GROUP_STATUSES)[number];

/** How the list of error groups can be ordered: most recent last occurrence, most recent first occurrence, most events. */
export const ERROR_GROUP_SORTS = ['last-seen', 'first-seen', 'events'] as const;
export type ErrorGroupSort = (typeof ERROR_GROUP_SORTS)[number];

export const ERROR_GROUP_PAGE_SIZE = 20;

/** The error histogram covers the last 24 hours, one bar per hour. */
export const ERROR_HISTOGRAM_HOURS = 24;

const SEARCH_MAX_LENGTH = 200;
const BULK_MAX_GROUPS = 100;

const groupIdsSchema = z.array(z.string().uuid()).min(1).max(BULK_MAX_GROUPS);

export const listErrorGroupsSchema = z.object({
  status: z.enum(ERROR_GROUP_STATUSES).default('active'),
  service: z.string().trim().min(1).max(255).nullable().default(null),
  search: z.string().trim().max(SEARCH_MAX_LENGTH).default(''),
  sort: z.enum(ERROR_GROUP_SORTS).default('last-seen'),
  page: z.number().int().min(1).default(1),
});

export const changeErrorGroupsStatusSchema = z.object({
  groupIds: groupIdsSchema,
  status: z.enum(ERROR_GROUP_STATUSES),
});

export const assignErrorGroupsSchema = z.object({
  groupIds: groupIdsSchema,
  /** Null leaves the groups without an assignee. */
  assigneeId: z.string().uuid().nullable(),
});

export const mergeErrorGroupsSchema = z.object({
  targetId: z.string().uuid(),
  groupIds: groupIdsSchema,
});

export type ListErrorGroupsInput = z.infer<typeof listErrorGroupsSchema>;
export type ChangeErrorGroupsStatusInput = z.infer<typeof changeErrorGroupsStatusSchema>;
export type AssignErrorGroupsInput = z.infer<typeof assignErrorGroupsSchema>;
export type MergeErrorGroupsInput = z.infer<typeof mergeErrorGroupsSchema>;
