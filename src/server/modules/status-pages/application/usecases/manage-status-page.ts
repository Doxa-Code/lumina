import { ConflictError, NotFoundError } from '../../../../../shared/app-error.js';
import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { overallStatusOf } from '../../domain/overall-status.js';
import { type InvalidStatusIncidentError, StatusIncident, type StatusIncidentResolvedError } from '../../domain/status-incident.js';
import { type InvalidStatusPageError, StatusPage } from '../../domain/status-page.js';
import type {
  OpenIncidentInput,
  PostIncidentUpdateInput,
  PublicStatus,
  SaveStatusPageInput,
  StatusIncidentOutput,
  StatusPageOutput,
} from '../dto/status-page-dto.js';
import type { StatusComponents, StatusIncidentRepository, StatusPageRepository } from './status-page-ports.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const PUBLIC_HISTORY_DAYS = 14;
const MANAGED_HISTORY_DAYS = 90;

export class StatusPageSlugTakenError extends ConflictError<'STATUS_PAGE_SLUG_TAKEN'> {
  constructor() {
    super('STATUS_PAGE_SLUG_TAKEN', 'Another project already uses this address.');
  }
}

export class StatusPageNotFoundError extends NotFoundError<'STATUS_PAGE_NOT_FOUND'> {
  constructor() {
    super('STATUS_PAGE_NOT_FOUND', 'There is no published status page at this address.');
  }
}

export class StatusIncidentNotFoundError extends NotFoundError<'STATUS_INCIDENT_NOT_FOUND'> {
  constructor() {
    super('STATUS_INCIDENT_NOT_FOUND', 'The incident does not exist in this project.');
  }
}

export class GetStatusPage {
  constructor(private readonly pages: StatusPageRepository) {}

  async execute(input: { projectId: string }): Promise<StatusPageOutput | null> {
    return (await this.pages.findByProject(input.projectId))?.snapshot() ?? null;
  }
}

export class SaveStatusPage {
  constructor(
    private readonly pages: StatusPageRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: SaveStatusPageInput): Promise<Either<InvalidStatusPageError | StatusPageSlugTakenError, StatusPageOutput>> {
    const { projectId, ...settings } = input;
    const now = this.clock.now();
    const existing = await this.pages.findByProject(projectId);
    const page = existing ? existing.change(settings, now) : StatusPage.create(this.ids.next(), projectId, settings, now);
    if (isLeft(page)) return page;
    const saved = page.value;
    const owner = await this.pages.findBySlug(saved.snapshot().slug);
    if (owner && owner.snapshot().projectId !== projectId) return left(new StatusPageSlugTakenError());
    await this.pages.save(saved);
    return right(saved.snapshot());
  }
}

export class ListStatusIncidents {
  constructor(
    private readonly incidents: StatusIncidentRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: { projectId: string }): Promise<StatusIncidentOutput[]> {
    const since = new Date(this.clock.now().getTime() - MANAGED_HISTORY_DAYS * DAY_MS);
    return (await this.incidents.listRecent(input.projectId, since, 100)).map((incident) => incident.snapshot());
  }
}

export class OpenStatusIncident {
  constructor(
    private readonly incidents: StatusIncidentRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: OpenIncidentInput): Promise<Either<InvalidStatusIncidentError, StatusIncidentOutput>> {
    const opened = StatusIncident.open({ incident: this.ids.next(), update: this.ids.next() }, input.projectId, input, this.clock.now());
    if (isLeft(opened)) return opened;
    await this.incidents.save(opened.value);
    return right(opened.value.snapshot());
  }
}

export class PostStatusIncidentUpdate {
  constructor(
    private readonly incidents: StatusIncidentRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: PostIncidentUpdateInput,
  ): Promise<Either<StatusIncidentNotFoundError | InvalidStatusIncidentError | StatusIncidentResolvedError, StatusIncidentOutput>> {
    const incident = await this.incidents.findById(input.projectId, input.incidentId);
    if (!incident) return left(new StatusIncidentNotFoundError());
    const posted = incident.postUpdate(this.ids.next(), input.status, input.message, this.clock.now());
    if (isLeft(posted)) return posted;
    await this.incidents.save(incident);
    return right(incident.snapshot());
  }
}

/** What anyone reads at /status/<slug>: only a published page, without the project internals. */
export class GetPublicStatus {
  constructor(
    private readonly pages: StatusPageRepository,
    private readonly incidents: StatusIncidentRepository,
    private readonly components: StatusComponents,
    private readonly clock: Clock,
  ) {}

  async execute(input: { slug: string }): Promise<Either<StatusPageNotFoundError, PublicStatus>> {
    const page = (await this.pages.findBySlug(input.slug.toLowerCase()))?.snapshot();
    if (!page || !page.published) return left(new StatusPageNotFoundError());
    const since = new Date(this.clock.now().getTime() - PUBLIC_HISTORY_DAYS * DAY_MS);
    const [components, incidents] = await Promise.all([this.components.componentsOf(page.projectId), this.incidents.listRecent(page.projectId, since, 50)]);
    const shown = incidents
      .map((incident) => incident.snapshot())
      .sort((a, b) => Number(a.status === 'resolved') - Number(b.status === 'resolved') || b.startedAt.getTime() - a.startedAt.getTime())
      .map(({ id, title, impact, status, startedAt, resolvedAt, updates }) => ({ id, title, impact, status, startedAt, resolvedAt, updates }));
    const open = shown.filter((incident) => incident.status !== 'resolved');
    return right({
      title: page.title,
      description: page.description,
      overall: overallStatusOf(
        components.map((component) => component.state),
        open.map((incident) => incident.impact),
      ),
      components,
      incidents: shown,
    });
  }
}
