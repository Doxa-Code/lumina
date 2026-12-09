import { NotFoundError } from '../../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import { errorOccurrenceDetailOf } from '../../domain/error-occurrence-detail.js';
import type { ErrorGroupBrief } from '../dto/error-group-brief-dto.js';
import type { ErrorGroupBriefs } from './error-group-briefs.js';

export class ErrorGroupBriefNotFoundError extends NotFoundError<'ERROR_GROUPS_NOT_FOUND'> {
  constructor() {
    super('ERROR_GROUPS_NOT_FOUND', 'The error group does not exist in this project.');
  }
}

/** The page the support team opens for an error group, and what the help desk and the assistant are told about it. */
export class GetErrorGroupBrief {
  constructor(private readonly errorGroups: ErrorGroupBriefs) {}

  async execute(input: { projectId: string; errorGroupId: string }): Promise<Either<ErrorGroupBriefNotFoundError, ErrorGroupBrief>> {
    const errorGroup = await this.errorGroups.find(input.projectId, input.errorGroupId);
    if (!errorGroup) return left(new ErrorGroupBriefNotFoundError());
    const span = await this.errorGroups.latestErrorSpan(input.projectId, errorGroup);
    return right({ ...errorGroup, latestOccurrence: span ? errorOccurrenceDetailOf(span) : null });
  }
}
