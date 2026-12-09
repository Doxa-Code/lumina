import { BusinessRuleError, ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

export const INCIDENT_IMPACTS = ['degraded', 'outage'] as const;
export const INCIDENT_STATUSES = ['investigating', 'identified', 'monitoring', 'resolved'] as const;
export type IncidentImpact = (typeof INCIDENT_IMPACTS)[number];
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export class InvalidStatusIncidentError extends ValidationError<'STATUS_INCIDENT_INVALID'> {
  constructor(field: 'title' | 'message') {
    super('STATUS_INCIDENT_INVALID', `The incident ${field} is invalid.`, { field });
  }
}

export class StatusIncidentResolvedError extends BusinessRuleError<'STATUS_INCIDENT_RESOLVED'> {
  constructor() {
    super('STATUS_INCIDENT_RESOLVED', 'The incident is resolved: open a new one.');
  }
}

export interface IncidentUpdate {
  id: string;
  status: IncidentStatus;
  message: string;
  postedAt: Date;
}

export interface StatusIncidentSnapshot {
  id: string;
  projectId: string;
  title: string;
  impact: IncidentImpact;
  status: IncidentStatus;
  startedAt: Date;
  resolvedAt: Date | null;
  /** Oldest first. */
  updates: IncidentUpdate[];
}

const validMessage = (message: string) => {
  const trimmed = message.trim();
  return trimmed.length === 0 || trimmed.length > 5000 ? null : trimmed;
};

/** Something the customers are told about on the status page, with the updates posted while it lasts. */
export class StatusIncident {
  private constructor(private props: StatusIncidentSnapshot) {}

  static open(
    ids: { incident: string; update: string },
    projectId: string,
    report: { title: string; impact: IncidentImpact; message: string },
    at: Date,
  ): Either<InvalidStatusIncidentError, StatusIncident> {
    const title = report.title.trim();
    if (title.length === 0 || title.length > 200) return left(new InvalidStatusIncidentError('title'));
    const message = validMessage(report.message);
    if (!message) return left(new InvalidStatusIncidentError('message'));
    return right(
      new StatusIncident({
        id: ids.incident,
        projectId,
        title,
        impact: report.impact,
        status: 'investigating',
        startedAt: at,
        resolvedAt: null,
        updates: [{ id: ids.update, status: 'investigating', message, postedAt: at }],
      }),
    );
  }

  static restore(snapshot: StatusIncidentSnapshot): StatusIncident {
    return new StatusIncident({ ...snapshot, updates: snapshot.updates.map((update) => ({ ...update })) });
  }

  get id(): string {
    return this.props.id;
  }

  /** Tells the customers how it goes; `resolved` ends the incident. */
  postUpdate(id: string, status: IncidentStatus, message: string, at: Date): Either<InvalidStatusIncidentError | StatusIncidentResolvedError, IncidentUpdate> {
    if (this.props.status === 'resolved') return left(new StatusIncidentResolvedError());
    const text = validMessage(message);
    if (!text) return left(new InvalidStatusIncidentError('message'));
    const update = { id, status, message: text, postedAt: at };
    this.props = { ...this.props, status, resolvedAt: status === 'resolved' ? at : null, updates: [...this.props.updates, update] };
    return right(update);
  }

  snapshot(): StatusIncidentSnapshot {
    return { ...this.props, updates: this.props.updates.map((update) => ({ ...update })) };
  }
}
