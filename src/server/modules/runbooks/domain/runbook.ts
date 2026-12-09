import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

export class InvalidRunbookError extends ValidationError<'RUNBOOK_INVALID'> {
  constructor(field: 'title' | 'body' | 'errorTextPattern' | 'serviceName') {
    super('RUNBOOK_INVALID', `The runbook ${field} is invalid.`, { field });
  }
}

export interface RunbookContent {
  title: string;
  /** Markdown: what to check, who to call, how to fix. */
  body: string;
  /** Text an error group title contains, case ignored, for the runbook to show with it. */
  errorTextPattern: string | null;
  /** Only error groups of this service; with no pattern, every error group of the service. */
  serviceName: string | null;
}

export interface RunbookSnapshot extends RunbookContent {
  id: string;
  projectId: string;
  updatedAt: Date;
}

/** What the on-call or support person reads to handle an error group. */
export interface ErrorGroupFacts {
  id: string;
  title: string;
  type: string | null;
  services: string[];
}

const blankToNull = (value: string | null) => (value && value.trim() !== '' ? value.trim() : null);

function validContent(content: RunbookContent): Either<InvalidRunbookError, RunbookContent> {
  const title = content.title.trim();
  const body = content.body.trim();
  const errorTextPattern = blankToNull(content.errorTextPattern);
  const serviceName = blankToNull(content.serviceName);
  if (title.length === 0 || title.length > 200) return left(new InvalidRunbookError('title'));
  if (body.length === 0 || body.length > 20_000) return left(new InvalidRunbookError('body'));
  if (errorTextPattern !== null && (errorTextPattern.length < 3 || errorTextPattern.length > 200)) return left(new InvalidRunbookError('errorTextPattern'));
  if (serviceName !== null && serviceName.length > 255) return left(new InvalidRunbookError('serviceName'));
  return right({ title, body, errorTextPattern, serviceName });
}

/** How to handle a kind of error: shown with the error groups its rule matches, or pinned to one by hand. */
export class Runbook {
  private constructor(private props: RunbookSnapshot) {}

  static create(id: string, projectId: string, content: RunbookContent, now: Date): Either<InvalidRunbookError, Runbook> {
    const valid = validContent(content);
    return valid.ok ? right(new Runbook({ ...valid.value, id, projectId, updatedAt: now })) : valid;
  }

  static restore(snapshot: RunbookSnapshot): Runbook {
    return new Runbook({ ...snapshot });
  }

  get id(): string {
    return this.props.id;
  }

  change(content: RunbookContent, now: Date): Either<InvalidRunbookError, Runbook> {
    const valid = validContent(content);
    if (!valid.ok) return valid;
    this.props = { ...this.props, ...valid.value, updatedAt: now };
    return right(this);
  }

  /** A runbook without rules matches nothing on its own: it is only pinned by hand. */
  matches(errorGroup: ErrorGroupFacts): boolean {
    const { errorTextPattern, serviceName } = this.props;
    if (!errorTextPattern && !serviceName) return false;
    if (serviceName && !errorGroup.services.includes(serviceName)) return false;
    if (!errorTextPattern) return true;
    const text = `${errorGroup.type ?? ''} ${errorGroup.title}`.toLowerCase();
    return text.includes(errorTextPattern.toLowerCase());
  }

  snapshot(): RunbookSnapshot {
    return { ...this.props };
  }
}
