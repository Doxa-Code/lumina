import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

/** Who or what a timeline follows: a person using the observed application, or one browser session. */
export type TimelineSubjectKind = 'end-user' | 'browser-session';

/** OpenTelemetry attributes that name the end user, the most specific first. */
const END_USER_KEYS = ['enduser.id', 'user.id', 'enduser.email', 'user.email'] as const;
const BROWSER_SESSION_KEYS = ['session.id'] as const;
const IDENTIFIER_MAX_LENGTH = 256;

export class InvalidTimelineSubjectError extends ValidationError<'TIMELINE_SUBJECT_INVALID'> {
  constructor() {
    super('TIMELINE_SUBJECT_INVALID', 'The identifier must have from 1 to 256 characters.');
  }
}

export class TimelineSubject {
  private constructor(
    readonly kind: TimelineSubjectKind,
    readonly identifier: string,
  ) {}

  static create(kind: TimelineSubjectKind, identifier: string): Either<InvalidTimelineSubjectError, TimelineSubject> {
    const trimmed = identifier.trim();
    if (trimmed.length === 0 || trimmed.length > IDENTIFIER_MAX_LENGTH) return left(new InvalidTimelineSubjectError());
    return right(new TimelineSubject(kind, trimmed));
  }

  /** The attributes where telemetry carries this subject. */
  get attributeKeys(): readonly string[] {
    return this.kind === 'end-user' ? END_USER_KEYS : BROWSER_SESSION_KEYS;
  }

  /** The end user named by a set of attributes, or null when they name nobody. */
  static endUserOf(attributes: Readonly<Record<string, unknown>>): string | null {
    for (const key of END_USER_KEYS) {
      const value = attributes[key];
      if ((typeof value === 'string' && value.trim() !== '') || typeof value === 'number') return String(value).trim();
    }
    return null;
  }

  static get endUserAttributeKeys(): readonly string[] {
    return END_USER_KEYS;
  }
}
