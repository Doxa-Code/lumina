import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

export class InvalidStatusPageError extends ValidationError<'STATUS_PAGE_INVALID'> {
  constructor(field: 'slug' | 'title' | 'description') {
    super('STATUS_PAGE_INVALID', `The status page ${field} is invalid.`, { field });
  }
}

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;

export interface StatusPageSettings {
  slug: string;
  title: string;
  description: string | null;
  published: boolean;
}

export interface StatusPageSnapshot extends StatusPageSettings {
  id: string;
  projectId: string;
  updatedAt: Date;
}

function validSettings(settings: StatusPageSettings): Either<InvalidStatusPageError, StatusPageSettings> {
  const slug = settings.slug.trim().toLowerCase();
  const title = settings.title.trim();
  const description = settings.description?.trim() || null;
  if (!SLUG.test(slug)) return left(new InvalidStatusPageError('slug'));
  if (title.length === 0 || title.length > 120) return left(new InvalidStatusPageError('title'));
  if (description !== null && description.length > 1000) return left(new InvalidStatusPageError('description'));
  return right({ slug, title, description, published: settings.published });
}

/** The public page of a project at /status/<slug>: its monitors and incidents, readable by anyone once published. */
export class StatusPage {
  private constructor(private props: StatusPageSnapshot) {}

  static create(id: string, projectId: string, settings: StatusPageSettings, now: Date): Either<InvalidStatusPageError, StatusPage> {
    const valid = validSettings(settings);
    return valid.ok ? right(new StatusPage({ ...valid.value, id, projectId, updatedAt: now })) : valid;
  }

  static restore(snapshot: StatusPageSnapshot): StatusPage {
    return new StatusPage({ ...snapshot });
  }

  change(settings: StatusPageSettings, now: Date): Either<InvalidStatusPageError, StatusPage> {
    const valid = validSettings(settings);
    if (!valid.ok) return valid;
    this.props = { ...this.props, ...valid.value, updatedAt: now };
    return right(this);
  }

  snapshot(): StatusPageSnapshot {
    return { ...this.props };
  }
}
