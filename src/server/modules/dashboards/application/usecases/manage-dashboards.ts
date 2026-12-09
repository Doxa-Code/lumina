import type { DashboardVisibility } from '../../../../../shared/dashboard-definition.js';
import { type Either, right } from '../../../../../shared/either.js';
import { Dashboard } from '../../domain/dashboard.js';
import type { DashboardNameInvalidError, DashboardNotFoundError, DashboardOwnerOnlyError } from '../../domain/dashboard-errors.js';
import type { DashboardSummary, DashboardView, Viewer } from '../dto/dashboard-dto.js';
import type { Clock } from './clock.js';
import type { DashboardRepository } from './dashboard-repository.js';
import type { IdGenerator } from './id-generator.js';
import { openDashboard, summaryOf, viewOf } from './open-dashboard.js';

/** Creates, lists, opens, describes, shares, duplicates and deletes the dashboards of a project. */
export class ManageDashboards {
  constructor(
    private readonly dashboards: DashboardRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /** The dashboards open to the viewer: their own and the ones shared with the team. */
  async list(viewer: Viewer): Promise<DashboardSummary[]> {
    const all = await this.dashboards.allOf(viewer.projectId);
    return all.filter((dashboard) => dashboard.isOpenTo(viewer.userId)).map((dashboard) => summaryOf(dashboard, viewer));
  }

  async get(viewer: Viewer, id: string): Promise<Either<DashboardNotFoundError, DashboardView>> {
    const opened = await openDashboard(this.dashboards, viewer, id);
    return opened.ok ? right(viewOf(opened.value, viewer)) : opened;
  }

  async create(viewer: Viewer, input: { name: string; description: string }): Promise<Either<DashboardNameInvalidError, { id: string }>> {
    const created = Dashboard.create({ id: this.ids.next(), projectId: viewer.projectId, ownerId: viewer.userId, ...input, now: this.clock.now() });
    if (!created.ok) return created;
    await this.dashboards.save(created.value);
    return right({ id: created.value.id });
  }

  async describe(
    viewer: Viewer,
    input: { id: string; name: string; description: string },
  ): Promise<Either<DashboardNotFoundError | DashboardNameInvalidError, void>> {
    const opened = await openDashboard(this.dashboards, viewer, input.id);
    if (!opened.ok) return opened;
    const described = opened.value.describe(input, this.clock.now());
    if (!described.ok) return described;
    await this.dashboards.save(opened.value);
    return right();
  }

  async changeVisibility(
    viewer: Viewer,
    input: { id: string; visibility: DashboardVisibility },
  ): Promise<Either<DashboardNotFoundError | DashboardOwnerOnlyError, void>> {
    const opened = await openDashboard(this.dashboards, viewer, input.id);
    if (!opened.ok) return opened;
    const changed = opened.value.changeVisibility(input.visibility, viewer.userId, this.clock.now());
    if (!changed.ok) return changed;
    await this.dashboards.save(opened.value);
    return right();
  }

  async duplicate(viewer: Viewer, input: { id: string; name: string }): Promise<Either<DashboardNotFoundError | DashboardNameInvalidError, { id: string }>> {
    const opened = await openDashboard(this.dashboards, viewer, input.id);
    if (!opened.ok) return opened;
    const copy = opened.value.duplicate({
      id: this.ids.next(),
      ownerId: viewer.userId,
      name: input.name,
      nextWidgetId: () => this.ids.next(),
      now: this.clock.now(),
    });
    if (!copy.ok) return copy;
    await this.dashboards.save(copy.value);
    return right({ id: copy.value.id });
  }

  async remove(viewer: Viewer, id: string): Promise<Either<DashboardNotFoundError, void>> {
    const opened = await openDashboard(this.dashboards, viewer, id);
    if (!opened.ok) return opened;
    await this.dashboards.remove(viewer.projectId, id);
    return right();
  }
}
