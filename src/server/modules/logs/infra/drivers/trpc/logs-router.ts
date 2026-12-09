import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { LOG_DROP_RULE_KINDS } from '../../../../../../shared/log-drop-rules.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { DraftLogAlert } from '../../../application/usecases/draft-log-alert.js';
import type { GetLogHistogram } from '../../../application/usecases/get-log-histogram.js';
import type { ListFieldValues } from '../../../application/usecases/list-field-values.js';
import type { ListLogFields } from '../../../application/usecases/list-log-fields.js';
import type { AddLogDropRule, ListLogDropRules, RemoveLogDropRule } from '../../../application/usecases/log-drop-rules.js';
import type { SearchLogs } from '../../../application/usecases/search-logs.js';

export interface LogsUseCases {
  searchLogs: SearchLogs;
  getLogHistogram: GetLogHistogram;
  listFieldValues: ListFieldValues;
  listLogFields: ListLogFields;
  listLogDropRules: ListLogDropRules;
  addLogDropRule: AddLogDropRule;
  removeLogDropRule: RemoveLogDropRule;
  draftLogAlert: DraftLogAlert;
}

/** Most logs one page of a search shows. */
const MAX_PAGE = 200;

const searchSchema = z.object({
  query: z.string().max(2000).default(''),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

/** The log search (bar, histogram, fields panel) and the drop rules of the project. */
export function createLogsModuleRouter(useCases: LogsUseCases) {
  return router({
    search: projectProcedure
      .input(
        searchSchema.extend({
          limit: z.number().int().min(1).max(MAX_PAGE).default(50),
          // `cursor` is the name tRPC infinite queries give the page to start from.
          cursor: z.object({ timestamp: z.coerce.date(), id: z.string().uuid() }).nullish(),
        }),
      )
      .query(({ ctx, input: { cursor, ...input } }) =>
        unwrap(() => useCases.searchLogs.execute({ projectId: ctx.project.id, ...input, before: cursor ?? undefined })),
      ),

    histogram: projectProcedure
      .input(searchSchema)
      .query(({ ctx, input }) => unwrap(() => useCases.getLogHistogram.execute({ projectId: ctx.project.id, ...input }))),

    fieldValues: projectProcedure
      .input(searchSchema.extend({ field: z.string().max(200) }))
      .query(({ ctx, input }) => unwrap(() => useCases.listFieldValues.execute({ projectId: ctx.project.id, ...input }))),

    fields: projectProcedure
      .input(z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }))
      .query(({ ctx, input }) => unwrap(() => useCases.listLogFields.execute({ projectId: ctx.project.id, ...input }))),

    alertFilters: projectProcedure
      .input(z.object({ query: z.string().max(2000).default('') }))
      .query(({ input }) => unwrap(async () => useCases.draftLogAlert.execute(input))),

    dropRules: projectProcedure.query(({ ctx }) =>
      unwrap(async () => right(await useCases.listLogDropRules.execute({ projectId: ctx.project.id }))),
    ),

    addDropRule: projectProcedure
      .input(z.object({ kind: z.enum(LOG_DROP_RULE_KINDS), value: z.string().max(1000) }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.addLogDropRule.execute({ projectId: ctx.project.id, ...input }))),

    removeDropRule: projectProcedure
      .input(z.object({ id: z.string().uuid() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.removeLogDropRule.execute({ projectId: ctx.project.id, ...input }))),
  });
}
