import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { buildTimeline } from '../../domain/timeline.js';
import { type InvalidTimelinePeriodError, timelinePeriod } from '../../domain/timeline-period.js';
import { type InvalidTimelineSubjectError, TimelineSubject } from '../../domain/timeline-subject.js';
import type { GetTimelineInput, TimelineOutput } from '../dto/timeline-dto.js';
import type { SupportTelemetry } from './support-telemetry.js';

/** How many requests and how many logs one timeline shows. */
export const TIMELINE_LIMIT = 200;

/** What one end user or browser session went through: the screen the support team opens from a ticket. */
export class GetTimeline {
  constructor(
    private readonly telemetry: SupportTelemetry,
    private readonly clock: Clock,
  ) {}

  async execute(input: GetTimelineInput): Promise<Either<InvalidTimelineSubjectError | InvalidTimelinePeriodError, TimelineOutput>> {
    const subject = TimelineSubject.create(input.kind, input.identifier);
    if (isLeft(subject)) return subject;
    const period = timelinePeriod(this.clock.now(), input.from, input.to);
    if (isLeft(period)) return period;

    const attributes = { attributeKeys: subject.value.attributeKeys, identifier: subject.value.identifier };
    // One more than shown tells whether the period had more.
    const [requests, logs] = await Promise.all([
      this.telemetry.requestsOf(input.projectId, attributes, period.value, TIMELINE_LIMIT + 1),
      this.telemetry.logsOf(input.projectId, attributes, period.value, TIMELINE_LIMIT + 1),
    ]);
    const timeline = buildTimeline(requests.slice(0, TIMELINE_LIMIT), logs.slice(0, TIMELINE_LIMIT));

    return right({
      kind: subject.value.kind,
      identifier: subject.value.identifier,
      from: period.value.from,
      to: period.value.to,
      summary: timeline.summary,
      entries: timeline.entries,
      truncated: requests.length > TIMELINE_LIMIT || logs.length > TIMELINE_LIMIT,
    });
  }
}
