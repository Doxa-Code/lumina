import type { AppError } from '../../../../../../shared/app-error.js';
import type { ErrorCode } from '../../../../../../shared/error-codes.js';
import type { Either } from '../../../../../../shared/either.js';
import type { RunbooksForErrorGroup } from '../../../../runbooks/application/usecases/manage-runbooks.js';
import type { GetErrorGroupBrief } from '../../../../support/application/usecases/get-error-group-brief.js';
import type { GetTimeline } from '../../../../support/application/usecases/get-timeline.js';
import type { AssistantSources, TimelineQuestion } from '../../../application/usecases/assistant-ports.js';
import type { AssistantErrorGroup, AssistantRunbook, AssistantTimeline } from '../../../domain/assistant-prompt.js';

/** Error groups and timelines from the support module, runbooks from the runbooks module. */
export class ModuleAssistantSources implements AssistantSources {
  constructor(
    private readonly getErrorGroupBrief: GetErrorGroupBrief,
    private readonly runbooksForErrorGroup: RunbooksForErrorGroup,
    private readonly getTimeline: GetTimeline,
  ) {}

  errorGroup(projectId: string, errorGroupId: string): Promise<Either<AppError<ErrorCode>, AssistantErrorGroup>> {
    return this.getErrorGroupBrief.execute({ projectId, errorGroupId });
  }

  async runbooksFor(projectId: string, errorGroupId: string): Promise<AssistantRunbook[]> {
    const runbooks = await this.runbooksForErrorGroup.execute({ projectId, errorGroupId });
    return runbooks.ok ? runbooks.value.map(({ title, body }) => ({ title, body })) : [];
  }

  timeline(question: TimelineQuestion): Promise<Either<AppError<ErrorCode>, AssistantTimeline>> {
    return this.getTimeline.execute(question);
  }
}
