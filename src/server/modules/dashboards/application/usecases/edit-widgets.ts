import type { AddWidgetInput, ArrangeWidgetsInput, ChangeWidgetInput } from '../../../../../shared/dashboard-definition.js';
import { type Either, right } from '../../../../../shared/either.js';
import type { Dashboard } from '../../domain/dashboard.js';
import type { DashboardNotFoundError, WidgetNotFoundError, WidgetQueryRequiredError } from '../../domain/dashboard-errors.js';
import type { Viewer } from '../dto/dashboard-dto.js';
import type { Clock } from './clock.js';
import type { DashboardRepository } from './dashboard-repository.js';
import type { IdGenerator } from './id-generator.js';
import { openDashboard } from './open-dashboard.js';

type EditError = DashboardNotFoundError | WidgetNotFoundError | WidgetQueryRequiredError;

/** Adds, changes, moves and removes the widgets of a dashboard open to the member. */
export class EditWidgets {
  constructor(
    private readonly dashboards: DashboardRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async add(viewer: Viewer, input: AddWidgetInput): Promise<Either<DashboardNotFoundError | WidgetQueryRequiredError, { id: string }>> {
    const { dashboardId, ...widget } = input;
    const id = this.ids.next();
    const edited = await this.edit(viewer, dashboardId, (dashboard, now) => dashboard.addWidget({ id, ...widget }, now));
    return edited.ok ? right({ id }) : edited;
  }

  async change(viewer: Viewer, input: ChangeWidgetInput): Promise<Either<EditError, void>> {
    const { dashboardId, widgetId, ...changes } = input;
    return this.edit(viewer, dashboardId, (dashboard, now) => dashboard.changeWidget(widgetId, changes, now));
  }

  async arrange(viewer: Viewer, input: ArrangeWidgetsInput): Promise<Either<DashboardNotFoundError | WidgetNotFoundError, void>> {
    return this.edit(viewer, input.dashboardId, (dashboard, now) => dashboard.arrange(input.widgets, now));
  }

  async remove(viewer: Viewer, input: { dashboardId: string; widgetId: string }): Promise<Either<DashboardNotFoundError | WidgetNotFoundError, void>> {
    return this.edit(viewer, input.dashboardId, (dashboard, now) => dashboard.removeWidget(input.widgetId, now));
  }

  private async edit<E>(
    viewer: Viewer,
    dashboardId: string,
    change: (dashboard: Dashboard, now: Date) => Either<E, unknown>,
  ): Promise<Either<DashboardNotFoundError | E, void>> {
    const opened = await openDashboard(this.dashboards, viewer, dashboardId);
    if (!opened.ok) return opened;
    const changed = change(opened.value, this.clock.now());
    if (!changed.ok) return changed;
    await this.dashboards.save(opened.value);
    return right();
  }
}
